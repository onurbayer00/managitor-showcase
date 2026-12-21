-- =============================================================================
-- Managitor · 0003 randevular, teklifler, fiyat listesi, aramalar (çekirdek)
-- 0001'den sonra çalıştırılır. Tekrar çalıştırılabilir.
-- =============================================================================

create sequence if not exists public.teklif_no;

-- ---------------------------------------------------------------------------
-- Fiyat listesi. Fiyatlar KDV dahil. Teklif hazırlarken seçilir;
-- "sitede" işaretli ve aktif olanlar web sitesinde görünür (site_icerik, 0004).
-- ---------------------------------------------------------------------------
create table if not exists public.fiyat_listesi (
  id          uuid primary key default gen_random_uuid(),
  kategori    text not null default 'Diğer' check (char_length(trim(kategori)) between 1 and 60),
  ad          text not null check (char_length(trim(ad)) between 2 and 120),
  aciklama    text check (aciklama is null or char_length(aciklama) <= 300),
  fiyat       numeric(12, 2) not null constraint fiyat_listesi_fiyat check (fiyat >= 0),
  birim       text not null default 'adet' check (birim in ('adet', 'takım', 'işlem', 'saat', 'litre')),
  kdv         int not null default 20 check (kdv in (0, 1, 10, 20)),
  sitede      boolean not null default false,
  aktif       boolean not null default true,
  sira        int not null default 0,
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid
);

-- ---------------------------------------------------------------------------
-- Randevular. saat "HH:MM" (İstanbul saati). Siteden gelen "yeni" olarak düşer,
-- tezgâh arayıp onaylar. Kapasite: aynı saatte yeni + onaylandı + geldi sayılır.
-- ---------------------------------------------------------------------------
create table if not exists public.randevular (
  id           uuid primary key default gen_random_uuid(),
  kod          text not null unique default ('R-' || upper(substr(md5(gen_random_uuid()::text), 1, 6))),
  kaynak       text not null default 'tezgah' check (kaynak in ('web', 'whatsapp', 'telefon', 'tezgah')),
  tarih        date not null,
  saat         text not null check (saat ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  islemler     text[] not null constraint randevu_islem check (
                 cardinality(islemler) between 1 and 8
                 and islemler <@ array['lastik', 'mevsim', 'balans', 'rot', 'aku', 'jant', 'bakim', 'diger']::text[]),
  ad           text not null check (char_length(trim(ad)) >= 2),
  telefon      text not null check (telefon ~ '^[1-9][0-9]{9}$'),
  plaka        text check (plaka is null or plaka ~ '^[0-9]{2} [A-Z]{1,3} [0-9]{2,5}$'),
  musteri_id   uuid references public.musteriler (id) on delete set null,
  arac_id      uuid references public.araclar (id) on delete set null,
  ilgili       jsonb,   -- randevunun çıktığı kayıt: { tablo, id, kod } (lastik oteli, talep, teklif)
  musteri_notu text check (musteri_notu is null or char_length(musteri_notu) <= 500),
  ic_not       text check (ic_not is null or char_length(ic_not) <= 1000),
  durum        text not null default 'onaylandi' check (durum in ('yeni', 'onaylandi', 'geldi', 'gelmedi', 'iptal')),
  ulasilamadi  int not null default 0 check (ulasilamadi between 0 and 99),
  atanan       uuid references public.profiller (id) on delete set null,
  olusturma    timestamptz not null default now(),
  guncelleme   timestamptz not null default now(),
  guncelleyen  uuid
);
create index if not exists randevular_tarih_i on public.randevular (tarih, saat);
create index if not exists randevular_yeni_i on public.randevular (olusturma) where durum = 'yeni';
create index if not exists randevular_musteri_i on public.randevular (musteri_id);

-- ---------------------------------------------------------------------------
-- Teklifler. kalemler: [{ ad, adet, birim, fiyat, iskonto (%), kdv (%) }]
-- toplam: müşterinin ödeyeceği KDV dahil tutar (listeleme için; hesap uygulamada).
-- ---------------------------------------------------------------------------
create table if not exists public.teklifler (
  id              uuid primary key default gen_random_uuid(),
  kod             text not null unique default ('TK-' || lpad(nextval('public.teklif_no')::text, 5, '0')),
  musteri_id      uuid references public.musteriler (id) on delete set null,
  arac_id         uuid references public.araclar (id) on delete set null,
  talep_id        uuid references public.talepler (id) on delete set null,
  ad              text not null check (char_length(trim(ad)) >= 2),
  telefon         text check (telefon is null or telefon ~ '^[1-9][0-9]{9}$'),
  plaka           text check (plaka is null or plaka ~ '^[0-9]{2} [A-Z]{1,3} [0-9]{2,5}$'),
  kalemler        jsonb not null default '[]'::jsonb constraint teklif_kalem check (jsonb_typeof(kalemler) = 'array' and jsonb_array_length(kalemler) between 1 and 60),
  kdv_dahil       boolean not null default true,
  toplam          numeric(12, 2) not null default 0 check (toplam >= 0),
  gecerlilik      date,
  durum           text not null default 'taslak' check (durum in ('taslak', 'gonderildi', 'kabul', 'red')),
  gonderim_tarihi timestamptz,
  red_nedeni      text check (red_nedeni is null or char_length(red_nedeni) <= 300),
  notlar          text check (notlar is null or char_length(notlar) <= 1000),
  hazirlayan      uuid references public.profiller (id) on delete set null,
  olusturma       timestamptz not null default now(),
  guncelleme      timestamptz not null default now(),
  guncelleyen     uuid
);
create index if not exists teklifler_durum_i on public.teklifler (durum, olusturma desc);
create index if not exists teklifler_musteri_i on public.teklifler (musteri_id);

-- ---------------------------------------------------------------------------
-- Aramalar: Aranacaklar listesinde yapılan her arama ve elle eklenen hatırlatmalar.
-- anahtar: lastik_oteli:<id>:<tarih> · aku_testleri:<id> · teklifler:<id> · musteriler:<id> · elle:<rastgele>
-- ---------------------------------------------------------------------------
create table if not exists public.aramalar (
  id          uuid primary key default gen_random_uuid(),
  konu        text not null check (konu in ('hatirlatma', 'teklif', 'aku', 'mevsim', 'gelmeyen')),
  anahtar     text not null check (char_length(anahtar) between 3 and 120),
  musteri_id  uuid references public.musteriler (id) on delete set null,
  ad          text not null check (char_length(trim(ad)) >= 2),
  telefon     text check (telefon is null or telefon ~ '^[1-9][0-9]{9}$'),
  aciklama    text check (aciklama is null or char_length(aciklama) <= 500),
  sonuc       text check (sonuc is null or sonuc in ('ulasildi', 'ulasilamadi', 'randevu', 'ilgilenmiyor', 'sonra')),
  notu        text check (notu is null or char_length(notu) <= 500),
  sonraki     date,
  deneme      int not null default 0 check (deneme between 0 and 99),
  yapan       uuid references public.profiller (id) on delete set null,
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid
);
create index if not exists aramalar_anahtar_i on public.aramalar (anahtar, olusturma desc);
create index if not exists aramalar_musteri_i on public.aramalar (musteri_id);

-- ---------------------------------------------------------------------------
-- Damga, yetki, RLS
-- randevular, teklifler, aramalar: aktif kullanıcı okur/ekler/günceller, yönetici siler.
-- fiyat_listesi: aktif kullanıcı okur (teklif için), yalnız yönetici yazar.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['fiyat_listesi', 'randevular', 'teklifler', 'aramalar'] loop
    execute format('drop trigger if exists %1$s_damga on public.%1$s', t);
    execute format('create trigger %1$s_damga before update on public.%1$s for each row execute function public.damga()', t);
    execute format('revoke all on public.%1$s from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%1$s to authenticated', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists %1$s_oku on public.%1$s', t);
    execute format('create policy %1$s_oku on public.%1$s for select to authenticated using (public.aktif())', t);
    execute format('drop policy if exists %1$s_ekle on public.%1$s', t);
    execute format('drop policy if exists %1$s_guncelle on public.%1$s', t);
    execute format('drop policy if exists %1$s_sil on public.%1$s', t);
    execute format('create policy %1$s_sil on public.%1$s for delete to authenticated using (public.yonetici())', t);
    if t = 'fiyat_listesi' then
      execute format('create policy %1$s_ekle on public.%1$s for insert to authenticated with check (public.yonetici())', t);
      execute format('create policy %1$s_guncelle on public.%1$s for update to authenticated using (public.yonetici()) with check (public.yonetici())', t);
    else
      execute format('create policy %1$s_ekle on public.%1$s for insert to authenticated with check (public.aktif())', t);
      execute format('create policy %1$s_guncelle on public.%1$s for update to authenticated using (public.aktif()) with check (public.aktif())', t);
    end if;
  end loop;
end $$;

revoke all on sequence public.teklif_no from anon;
grant usage on sequence public.teklif_no to authenticated;

-- ---------------------------------------------------------------------------
-- Web sitesinden randevu. Ziyaretçi (anon) tabloya yazamaz, yalnız bu fonksiyonu çağırır.
-- Kurallar firma.ayarlar'dan okunur: çalışma saatleri, özel günler, randevu aralığı,
-- kapasite, en erken / en geç gün. Kapasite dolu saate randevu alınmaz.
-- p: { ad, telefon, plaka, tarih "YYYY-MM-DD", saat "HH:MM", islemler [...], not, kvkk: true }
-- ---------------------------------------------------------------------------
create or replace function public.randevu_birak(p jsonb) returns text
  language plpgsql security definer set search_path = public as $$
declare
  v_ayar     jsonb;
  v_r        jsonb;
  v_tel      text := regexp_replace(coalesce(p ->> 'telefon', ''), '\D', '', 'g');
  v_tarih    date;
  v_saat     text := p ->> 'saat';
  v_simdi    timestamp := now() at time zone 'Europe/Istanbul';
  v_gun      jsonb;
  v_ozel     jsonb;
  v_acilis   text;
  v_kapanis  text;
  v_aralik   int;
  v_kapasite int;
  v_dk       int;
  v_islem    text[];
  v_kod      text;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'gecersiz istek'; end if;
  if coalesce((p ->> 'kvkk')::boolean, false) is not true then raise exception 'kvkk onayı gerekli'; end if;

  select coalesce(ayarlar, '{}'::jsonb) into v_ayar from public.firma where id = 1;
  v_ayar := coalesce(v_ayar, '{}'::jsonb);
  v_r := coalesce(v_ayar -> 'randevu', '{}'::jsonb);
  if coalesce((v_r ->> 'sitede_acik')::boolean, false) is not true then raise exception 'randevu kapalı'; end if;
  v_aralik := greatest(coalesce((v_r ->> 'aralik_dk')::int, 30), 5);
  v_kapasite := greatest(coalesce((v_r ->> 'kapasite')::int, 2), 1);

  if v_tel ~ '^0' then v_tel := substr(v_tel, 2); end if;
  if v_tel ~ '^90[0-9]{10}$' then v_tel := substr(v_tel, 3); end if;
  if v_tel !~ '^[1-9][0-9]{9}$' then raise exception 'telefon geçersiz'; end if;

  begin
    v_tarih := (p ->> 'tarih')::date;
  exception when others then
    raise exception 'tarih geçersiz';
  end;
  if v_tarih is null then raise exception 'tarih geçersiz'; end if;
  if v_saat is null or v_saat !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'saat geçersiz'; end if;
  if v_tarih < v_simdi::date or v_tarih > v_simdi::date + coalesce((v_r ->> 'ileri_gun')::int, 30) then raise exception 'tarih aralık dışında'; end if;
  if (v_tarih + v_saat::time) < v_simdi + make_interval(hours => coalesce((v_r ->> 'en_erken_saat')::int, 2)) then raise exception 'saat çok yakın'; end if;

  -- O gün açık mı, hangi saatler arası?
  select o into v_ozel from jsonb_array_elements(coalesce(v_ayar -> 'ozel_gunler', '[]'::jsonb)) o where o ->> 'tarih' = v_tarih::text limit 1;
  if v_ozel is not null then
    if coalesce((v_ozel ->> 'kapali')::boolean, false) then raise exception 'o gün kapalı'; end if;
    v_acilis := v_ozel ->> 'acilis';
    v_kapanis := v_ozel ->> 'kapanis';
  end if;
  if v_acilis is null or v_kapanis is null then
    v_gun := coalesce(v_ayar -> 'calisma_saatleri',
      '{"1":["08:30","18:30"],"2":["08:30","18:30"],"3":["08:30","18:30"],"4":["08:30","18:30"],"5":["08:30","18:30"],"6":["08:30","14:00"],"7":null}'::jsonb
    ) -> (extract(isodow from v_tarih)::int::text);
    if v_gun is null or jsonb_typeof(v_gun) <> 'array' then raise exception 'o gün kapalı'; end if;
    v_acilis := v_gun ->> 0;
    v_kapanis := v_gun ->> 1;
  end if;
  v_dk := (extract(epoch from (v_saat::time - v_acilis::time)) / 60)::int;
  if v_dk < 0 or v_dk % v_aralik <> 0 or v_saat::time + make_interval(mins => v_aralik) > v_kapanis::time then
    raise exception 'saat çalışma saatleri dışında';
  end if;

  select array_agg(distinct x) into v_islem from jsonb_array_elements_text(coalesce(p -> 'islemler', '[]'::jsonb)) x;
  if v_islem is null then raise exception 'randevu_islem'; end if;

  if (select count(*) from public.randevular where kaynak = 'web' and telefon = v_tel and olusturma > now() - interval '24 hours') >= 3 then
    raise exception 'çok fazla randevu: aynı telefon';
  end if;
  if (select count(*) from public.randevular where kaynak = 'web' and olusturma > now() - interval '1 hour') >= 30 then
    raise exception 'çok fazla randevu: site';
  end if;

  -- Aynı saate aynı anda iki istek gelirse sırayla değerlendirilir
  perform pg_advisory_xact_lock(hashtext('randevu:' || v_tarih::text || ' ' || v_saat));
  if (select count(*) from public.randevular where tarih = v_tarih and saat = v_saat and durum in ('yeni', 'onaylandi', 'geldi')) >= v_kapasite then
    raise exception 'saat dolu';
  end if;

  insert into public.randevular (kaynak, tarih, saat, islemler, ad, telefon, plaka, musteri_notu, durum)
  values ('web', v_tarih, v_saat, v_islem, trim(p ->> 'ad'), v_tel, public.plaka_duzelt(p ->> 'plaka'), nullif(trim(p ->> 'not'), ''), 'yeni')
  returning kod into v_kod;
  return v_kod;
end $$;

-- Sitedeki randevu formu dolu saatleri gösterebilsin. Kişisel bilgi döndürmez: yalnız gün, saat, sayı.
create or replace function public.randevu_doluluk(p_bas date, p_gun int default 14)
  returns table (tarih date, saat text, dolu int)
  language sql stable security definer set search_path = public as $$
  select r.tarih, r.saat, count(*)::int
  from public.randevular r
  where r.durum in ('yeni', 'onaylandi', 'geldi')
    and r.tarih >= greatest(p_bas, (now() at time zone 'Europe/Istanbul')::date)
    and r.tarih <= least(p_bas + least(greatest(coalesce(p_gun, 14), 1), 62), (now() at time zone 'Europe/Istanbul')::date + 92)
  group by r.tarih, r.saat
  order by r.tarih, r.saat
$$;

revoke all on function public.randevu_birak(jsonb), public.randevu_doluluk(date, int) from public;
grant execute on function public.randevu_birak(jsonb), public.randevu_doluluk(date, int) to anon, authenticated;
