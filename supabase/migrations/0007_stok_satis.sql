-- =============================================================================
-- Managitor · 0007 şubeler, stok, şubeler arası transfer, günlük satış
-- 0001–0006'dan sonra çalıştırılır. Tekrar çalıştırılabilir.
-- 0003 ya da 0004 yeniden çalıştırılırsa ardından bu dosya da yeniden çalıştırılır
-- (siteden randevu ve site içeriği işlevlerinin şube bilen hâli buradadır).
--
-- Stok adedi ve satışlar tablolara doğrudan yazılmaz; yalnız aşağıdaki işlevler yazar.
-- Böylece her adet değişiminin bir hareketi olur ve stok sıfırın altına inmez.
-- Aynı kuralların demo karşılığı: src/lib/demo-islevler.js
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Şubeler ve çalışanın şubesi
-- ---------------------------------------------------------------------------
create table if not exists public.subeler (
  id          uuid primary key default gen_random_uuid(),
  kod         text not null unique check (kod ~ '^[a-z0-9-]{2,40}$'),
  ad          text not null check (char_length(trim(ad)) between 2 and 60),
  tur         text not null default 'sube' check (tur in ('sube', 'depo')),
  adres       text check (adres is null or char_length(adres) <= 250),
  telefon     text check (telefon is null or char_length(telefon) <= 20),
  randevu     boolean not null default true,   -- siteden randevuda seçilebilir mi
  aktif       boolean not null default true,
  sira        int not null default 0,
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid
);

alter table public.profiller add column if not exists sube_id uuid references public.subeler (id) on delete set null;
alter table public.randevular add column if not exists sube_id uuid references public.subeler (id) on delete set null;
create index if not exists randevular_sube_i on public.randevular (sube_id, tarih);

-- Yönetici, muhasebe ve şubesi atanmamış çalışan bütün şubeleri; diğerleri yalnız kendi şubesini yönetir
create or replace function public.sube_gorur(p_sube uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiller
    where id = auth.uid() and aktif and (rol in ('yonetici', 'muhasebe') or sube_id is null or sube_id = p_sube))
$$;

-- ---------------------------------------------------------------------------
-- Ürünler. Satış fiyatı KDV dahil. Alış fiyatı ayrı tabloda: yalnız yönetici ve muhasebe görür.
-- ---------------------------------------------------------------------------
create sequence if not exists public.urun_no start 1001;

create table if not exists public.urunler (
  id          uuid primary key default gen_random_uuid(),
  kod         text not null unique default ('U-' || nextval('public.urun_no')::text) check (char_length(kod) between 1 and 40),
  tur         text not null check (tur in ('lastik', 'aku', 'jant')),
  marka       text not null check (char_length(trim(marka)) between 2 and 60),
  model       text check (model is null or char_length(model) <= 80),
  ebat        text check (ebat is null or char_length(ebat) <= 40),
  mevsim      text check (mevsim is null or mevsim in ('yaz', 'kis', 'dort_mevsim')),
  sinif       text,
  yuk_hiz     text check (yuk_hiz is null or char_length(yuk_hiz) <= 20),
  ah          int check (ah is null or ah between 1 and 1000),
  cca         int check (cca is null or cca between 1 and 3000),
  aku_tipi    text,
  jant_inc    numeric(4, 1) check (jant_inc is null or jant_inc between 4 and 40),
  bijon       text check (bijon is null or char_length(bijon) <= 20),
  malzeme     text,
  fiyat       numeric(12, 2) not null constraint urun_fiyat check (fiyat >= 0),
  kdv         int not null default 20 check (kdv in (0, 1, 10, 20)),
  aktif       boolean not null default true,
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid,
  constraint urun_lastik check (tur <> 'lastik' or char_length(coalesce(trim(ebat), '')) > 0),
  constraint urun_aku check (tur <> 'aku' or ah is not null),
  constraint urun_jant check (tur <> 'jant' or jant_inc is not null)
);
create index if not exists urunler_ebat_i on public.urunler (tur, ebat);

create table if not exists public.urun_maliyetleri (
  id          uuid primary key default gen_random_uuid(),
  urun_id     uuid not null unique references public.urunler (id) on delete cascade,
  alis        numeric(12, 2) not null check (alis >= 0),   -- KDV hariç
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid
);

create table if not exists public.stok (
  id          uuid primary key default gen_random_uuid(),
  urun_id     uuid not null references public.urunler (id) on delete cascade,
  sube_id     uuid not null references public.subeler (id) on delete restrict,
  adet        int not null default 0 constraint stok_adet check (adet >= 0),
  raf         text check (raf is null or char_length(raf) <= 30),
  dot         text check (dot is null or char_length(dot) <= 20),
  min_adet    int not null default 0 check (min_adet >= 0),
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid,
  constraint stok_urun_sube_key unique (urun_id, sube_id)
);
create index if not exists stok_sube_i on public.stok (sube_id);

-- ---------------------------------------------------------------------------
-- Satışlar. kalemler: [{ urun_id?, grup, ad, adet, birim, fiyat, iskonto (%), kdv (%) }], fiyat KDV dahil
-- toplam ve net veritabanında hesaplanır. Silinmez, gerekçesiyle iptal edilir.
-- ---------------------------------------------------------------------------
create sequence if not exists public.satis_no;

create table if not exists public.satislar (
  id           uuid primary key default gen_random_uuid(),
  kod          text not null unique default ('ST-' || lpad(nextval('public.satis_no')::text, 5, '0')),
  tarih        date not null default ((now() at time zone 'Europe/Istanbul')::date),
  sube_id      uuid not null references public.subeler (id) on delete restrict,
  musteri_id   uuid references public.musteriler (id) on delete set null,
  ad           text check (ad is null or char_length(ad) <= 160),
  telefon      text check (telefon is null or telefon ~ '^[1-9][0-9]{9}$'),
  plaka        text check (plaka is null or plaka ~ '^[0-9]{2} [A-Z]{1,3} [0-9]{2,5}$'),
  kalemler     jsonb not null constraint satis_kalem check (jsonb_typeof(kalemler) = 'array' and jsonb_array_length(kalemler) between 1 and 60),
  toplam       numeric(12, 2) not null check (toplam >= 0),
  net          numeric(12, 2) not null check (net >= 0),
  odeme        text not null constraint satis_odeme check (odeme in ('nakit', 'kart', 'havale', 'cari')),
  iptal        boolean not null default false,
  iptal_nedeni text,
  teklif_id    uuid references public.teklifler (id) on delete set null,
  is_emri_id   uuid,
  satan        uuid references public.profiller (id) on delete set null,
  olusturma    timestamptz not null default now(),
  guncelleme   timestamptz not null default now(),
  guncelleyen  uuid
);
create index if not exists satislar_tarih_i on public.satislar (tarih, sube_id);
create index if not exists satislar_musteri_i on public.satislar (musteri_id);

create table if not exists public.satis_maliyetleri (
  id          uuid primary key default gen_random_uuid(),
  satis_id    uuid not null unique references public.satislar (id) on delete cascade,
  maliyet     numeric(12, 2) not null default 0,
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid
);

-- ---------------------------------------------------------------------------
-- Şubeler arası istek: istendi → yolda (kaynaktan düşer) → teslim (hedefe girer); ya da red / iptal
-- ---------------------------------------------------------------------------
create sequence if not exists public.transfer_no;

create table if not exists public.transferler (
  id              uuid primary key default gen_random_uuid(),
  kod             text not null unique default ('TR-' || lpad(nextval('public.transfer_no')::text, 5, '0')),
  urun_id         uuid not null references public.urunler (id) on delete restrict,
  kaynak_id       uuid not null references public.subeler (id) on delete restrict,
  hedef_id        uuid not null references public.subeler (id) on delete restrict,
  adet            int not null check (adet > 0),
  durum           text not null default 'istendi' check (durum in ('istendi', 'yolda', 'teslim', 'red', 'iptal')),
  notu            text check (notu is null or char_length(notu) <= 300),
  isteyen         uuid references public.profiller (id) on delete set null,
  gonderen        uuid references public.profiller (id) on delete set null,
  teslim_alan     uuid references public.profiller (id) on delete set null,
  gonderim_tarihi timestamptz,
  teslim_tarihi   timestamptz,
  olusturma       timestamptz not null default now(),
  guncelleme      timestamptz not null default now(),
  guncelleyen     uuid,
  constraint transfer_ayni_sube check (kaynak_id <> hedef_id)
);
create index if not exists transferler_durum_i on public.transferler (durum, olusturma desc);

create table if not exists public.stok_hareketleri (
  id          uuid primary key default gen_random_uuid(),
  urun_id     uuid not null references public.urunler (id) on delete cascade,
  sube_id     uuid not null references public.subeler (id) on delete restrict,
  tur         text not null check (tur in ('giris', 'cikis', 'sayim', 'satis', 'iade', 'transfer')),
  adet        int not null,   -- artı: giriş, eksi: çıkış
  aciklama    text check (aciklama is null or char_length(aciklama) <= 300),
  satis_id    uuid references public.satislar (id) on delete set null,
  transfer_id uuid references public.transferler (id) on delete set null,
  yapan       uuid references public.profiller (id) on delete set null,
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid
);
create index if not exists stok_hareketleri_urun_i on public.stok_hareketleri (urun_id, olusturma desc);

-- Excel'den aktarılan açılış stoğu da hareketlerde görünsün
create or replace function public.stok_acilis() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if new.adet > 0 then   -- ic_hareket satırı sıfır adetle açar, buraya girmez
    insert into public.stok_hareketleri (urun_id, sube_id, tur, adet, aciklama, yapan)
    values (new.urun_id, new.sube_id, 'sayim', new.adet, 'Açılış stoğu', (select id from public.profiller where id = auth.uid()));
  end if;
  return new;
end $$;
drop trigger if exists stok_acilis on public.stok;
create trigger stok_acilis after insert on public.stok for each row execute function public.stok_acilis();

-- ---------------------------------------------------------------------------
-- İç işlevler (uygulamadan çağrılamaz)
-- ---------------------------------------------------------------------------
create or replace function public.ic_hareket(p_urun uuid, p_sube uuid, p_tur text, p_degisim int, p_aciklama text default null, p_satis uuid default null, p_transfer uuid default null) returns int
  language plpgsql security definer set search_path = public as $$
declare v_adet int;
begin
  insert into public.stok (urun_id, sube_id) values (p_urun, p_sube) on conflict on constraint stok_urun_sube_key do nothing;
  select adet into v_adet from public.stok where urun_id = p_urun and sube_id = p_sube for update;
  if v_adet + p_degisim < 0 then raise exception 'stok_yetersiz'; end if;
  update public.stok set adet = adet + p_degisim where urun_id = p_urun and sube_id = p_sube returning adet into v_adet;
  insert into public.stok_hareketleri (urun_id, sube_id, tur, adet, aciklama, satis_id, transfer_id, yapan)
  values (p_urun, p_sube, p_tur, p_degisim, nullif(trim(p_aciklama), ''), p_satis, p_transfer, auth.uid());
  return v_adet;
end $$;

-- Yetki denetimi çağıranda. Tutarlar teklif-hesap.js ile aynı: toplam satır toplamı, net KDV'ler düşülmüş hâli.
create or replace function public.ic_satis(p jsonb, p_is_emri uuid default null) returns public.satislar
  language plpgsql security definer set search_path = public as $$
declare
  v_k      jsonb := p -> 'kalemler';
  v_s      public.satislar;
  v_toplam numeric;
  v_kdv    numeric;
  x        record;
begin
  if jsonb_typeof(v_k) is distinct from 'array' or jsonb_array_length(v_k) = 0 then raise exception 'satis_kalem'; end if;
  if coalesce(p ->> 'odeme', '') not in ('nakit', 'kart', 'havale', 'cari') then raise exception 'satis_odeme'; end if;
  if p ->> 'odeme' = 'cari' and nullif(p ->> 'musteri_id', '') is null then raise exception 'satis_cari_musteri'; end if;
  if exists (
    select 1 from jsonb_array_elements(v_k) k
    where char_length(trim(coalesce(k ->> 'ad', ''))) = 0
       or coalesce((k ->> 'adet')::numeric, 0) <= 0
       or coalesce((k ->> 'fiyat')::numeric, -1) < 0
       or coalesce((k ->> 'iskonto')::numeric, 0) not between 0 and 100
       or coalesce((k ->> 'kdv')::numeric, 20) not in (0, 1, 10, 20)
  ) then raise exception 'satis_kalem'; end if;
  -- Stoktan düşülecek ürün tam sayı adetle satılır
  if exists (select 1 from jsonb_array_elements(v_k) k where nullif(k ->> 'urun_id', '') is not null and (k ->> 'adet')::numeric <> trunc((k ->> 'adet')::numeric)) then raise exception 'stok_adet'; end if;

  select round(sum(tutar), 2) into v_toplam
  from (select (k ->> 'adet')::numeric * (k ->> 'fiyat')::numeric * (1 - coalesce((k ->> 'iskonto')::numeric, 0) / 100) as tutar from jsonb_array_elements(v_k) k) t;
  select coalesce(sum(round(kdv, 2)), 0) into v_kdv
  from (
    select sum((k ->> 'adet')::numeric * (k ->> 'fiyat')::numeric * (1 - coalesce((k ->> 'iskonto')::numeric, 0) / 100) * o / (100 + o)) as kdv
    from jsonb_array_elements(v_k) k, lateral (select coalesce((k ->> 'kdv')::numeric, 20) as o) q
    group by o) t;

  insert into public.satislar (sube_id, musteri_id, ad, telefon, plaka, kalemler, toplam, net, odeme, teklif_id, is_emri_id, satan)
  values ((p ->> 'sube_id')::uuid, nullif(p ->> 'musteri_id', '')::uuid, nullif(trim(p ->> 'ad'), ''), nullif(p ->> 'telefon', ''), nullif(p ->> 'plaka', ''), v_k, v_toplam, v_toplam - v_kdv, p ->> 'odeme', nullif(p ->> 'teklif_id', '')::uuid, p_is_emri, auth.uid())
  returning * into v_s;

  -- Hep aynı sırayla kilitlenir; aynı anda giren iki satış birbirini beklemeye takılmaz
  for x in
    select (k ->> 'urun_id')::uuid as urun, sum((k ->> 'adet')::numeric)::int as adet
    from jsonb_array_elements(v_k) k where nullif(k ->> 'urun_id', '') is not null group by 1 order by 1
  loop
    perform public.ic_hareket(x.urun, v_s.sube_id, 'satis', -x.adet, null, v_s.id);
  end loop;

  insert into public.satis_maliyetleri (satis_id, maliyet)
  select v_s.id, coalesce(sum((k ->> 'adet')::numeric * m.alis), 0)
  from jsonb_array_elements(v_k) k join public.urun_maliyetleri m on m.urun_id = nullif(k ->> 'urun_id', '')::uuid;
  return v_s;
end $$;

-- ---------------------------------------------------------------------------
-- Uygulamanın çağırdığı işlevler
-- ---------------------------------------------------------------------------
create or replace function public.stok_isle(p_urun uuid, p_sube uuid, p_tur text, p_adet int, p_aciklama text default null) returns int
  language plpgsql security definer set search_path = public as $$
declare v_simdi int;
begin
  if not public.sube_gorur(p_sube) then raise exception 'row-level security' using errcode = '42501'; end if;
  if p_tur is null or p_tur not in ('giris', 'cikis', 'sayim') or p_adet is null or p_adet < 0 or (p_tur <> 'sayim' and p_adet = 0) then raise exception 'stok_adet'; end if;
  if p_tur = 'sayim' then
    select adet into v_simdi from public.stok where urun_id = p_urun and sube_id = p_sube for update;
    return public.ic_hareket(p_urun, p_sube, 'sayim', p_adet - coalesce(v_simdi, 0), p_aciklama);
  end if;
  return public.ic_hareket(p_urun, p_sube, p_tur, case when p_tur = 'giris' then p_adet else -p_adet end, p_aciklama);
end $$;

create or replace function public.transfer_iste(p_urun uuid, p_kaynak uuid, p_hedef uuid, p_adet int, p_not text default null) returns public.transferler
  language plpgsql security definer set search_path = public as $$
declare v_t public.transferler;
begin
  if not public.sube_gorur(p_hedef) then raise exception 'row-level security' using errcode = '42501'; end if;
  if p_kaynak = p_hedef then raise exception 'transfer_ayni_sube'; end if;
  if p_adet is null or p_adet <= 0 then raise exception 'stok_adet'; end if;
  if coalesce((select adet from public.stok where urun_id = p_urun and sube_id = p_kaynak), 0) < p_adet then raise exception 'stok_yetersiz'; end if;
  insert into public.transferler (urun_id, kaynak_id, hedef_id, adet, notu, isteyen)
  values (p_urun, p_kaynak, p_hedef, p_adet, nullif(trim(p_not), ''), auth.uid()) returning * into v_t;
  return v_t;
end $$;

-- Gönderme ve reddetme kaynak şubenin, teslim alma ve vazgeçme isteyen şubenin işidir
create or replace function public.transfer_ilerlet(p_id uuid, p_durum text) returns public.transferler
  language plpgsql security definer set search_path = public as $$
declare v_t public.transferler;
begin
  select * into v_t from public.transferler where id = p_id for update;
  if not found then raise exception 'Kayıt bulunamadı.'; end if;
  if not ((v_t.durum = 'istendi' and coalesce(p_durum, '') in ('yolda', 'red', 'iptal')) or (v_t.durum = 'yolda' and p_durum = 'teslim')) then raise exception 'transfer_durum'; end if;
  if not public.sube_gorur(case when p_durum in ('yolda', 'red') then v_t.kaynak_id else v_t.hedef_id end) then raise exception 'row-level security' using errcode = '42501'; end if;
  if p_durum = 'yolda' then
    perform public.ic_hareket(v_t.urun_id, v_t.kaynak_id, 'transfer', -v_t.adet, null, null, v_t.id);
  elsif p_durum = 'teslim' then
    perform public.ic_hareket(v_t.urun_id, v_t.hedef_id, 'transfer', v_t.adet, null, null, v_t.id);
  end if;
  update public.transferler set
    durum = p_durum,
    gonderen = case when p_durum = 'yolda' then auth.uid() else gonderen end,
    gonderim_tarihi = case when p_durum = 'yolda' then now() else gonderim_tarihi end,
    teslim_alan = case when p_durum = 'teslim' then auth.uid() else teslim_alan end,
    teslim_tarihi = case when p_durum = 'teslim' then now() else teslim_tarihi end
  where id = p_id returning * into v_t;
  return v_t;
end $$;

create or replace function public.satis_kaydet(p jsonb) returns public.satislar
  language plpgsql security definer set search_path = public as $$
begin
  if not public.sube_gorur(nullif(p ->> 'sube_id', '')::uuid) or exists (select 1 from public.profiller where id = auth.uid() and rol = 'atolye') then
    raise exception 'row-level security' using errcode = '42501';
  end if;
  return public.ic_satis(p);
end $$;

create or replace function public.satis_iptal(p_id uuid, p_neden text) returns public.satislar
  language plpgsql security definer set search_path = public as $$
declare v_s public.satislar; x record;
begin
  if not public.mali_yetkili() then raise exception 'row-level security' using errcode = '42501'; end if;
  select * into v_s from public.satislar where id = p_id for update;
  if not found then raise exception 'Kayıt bulunamadı.'; end if;
  if v_s.iptal then raise exception 'satis_zaten_iptal'; end if;
  if char_length(trim(coalesce(p_neden, ''))) < 3 then raise exception 'satis_iptal_neden'; end if;
  for x in
    select (k ->> 'urun_id')::uuid as urun, sum((k ->> 'adet')::numeric)::int as adet
    from jsonb_array_elements(v_s.kalemler) k where nullif(k ->> 'urun_id', '') is not null group by 1 order by 1
  loop
    perform public.ic_hareket(x.urun, v_s.sube_id, 'iade', x.adet, 'Satış iptali', v_s.id);
  end loop;
  update public.satislar set iptal = true, iptal_nedeni = trim(p_neden) where id = p_id returning * into v_s;
  return v_s;
end $$;

-- Gün ve şube başına satış toplamları. Maliyet yalnız yönetici ve muhasebeye döner, diğerlerine boş.
create or replace function public.satis_ozeti(p_bas date, p_bit date)
  returns table (tarih date, sube_id uuid, adet int, toplam numeric, net numeric, maliyet numeric, odemeler jsonb, gruplar jsonb)
  language sql stable security definer set search_path = public as $$
  with s as (
    select x.* from public.satislar x where not x.iptal and x.tarih between p_bas and p_bit and public.sube_gorur(x.sube_id)
  ), t as (
    select s.tarih, s.sube_id, count(*)::int as adet, sum(s.toplam) as toplam, sum(s.net) as net, coalesce(sum(m.maliyet), 0) as maliyet
    from s left join public.satis_maliyetleri m on m.satis_id = s.id group by 1, 2
  ), o as (
    select tarih, sube_id, jsonb_object_agg(odeme, tutar) as odemeler
    from (select s.tarih, s.sube_id, s.odeme, sum(s.toplam) as tutar from s group by 1, 2, 3) q group by 1, 2
  ), g as (
    select tarih, sube_id, jsonb_object_agg(grup, tutar) as gruplar
    from (
      select s.tarih, s.sube_id, coalesce(nullif(k ->> 'grup', ''), 'diger') as grup,
             round(sum((k ->> 'adet')::numeric * (k ->> 'fiyat')::numeric * (1 - coalesce((k ->> 'iskonto')::numeric, 0) / 100)), 2) as tutar
      from s, jsonb_array_elements(s.kalemler) k group by 1, 2, 3) q group by 1, 2
  )
  select t.tarih, t.sube_id, t.adet, t.toplam, t.net, case when public.mali_yetkili() then t.maliyet end, o.odemeler, g.gruplar
  from t join o using (tarih, sube_id) join g using (tarih, sube_id) order by 1, 2
$$;

-- ---------------------------------------------------------------------------
-- Damga, yetkiler ve satır güvenliği
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['subeler', 'urunler', 'urun_maliyetleri', 'stok', 'satislar', 'satis_maliyetleri', 'transferler', 'stok_hareketleri'] loop
    execute format('drop trigger if exists %1$s_damga on public.%1$s', t);
    execute format('create trigger %1$s_damga before update on public.%1$s for each row execute function public.damga()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('revoke all on public.%1$s from anon, authenticated', t);
    execute format('grant select on public.%1$s to authenticated', t);
    execute format('drop policy if exists %1$s_oku on public.%1$s', t);
    execute format('drop policy if exists %1$s_ekle on public.%1$s', t);
    execute format('drop policy if exists %1$s_guncelle on public.%1$s', t);
    execute format('drop policy if exists %1$s_sil on public.%1$s', t);
  end loop;
  -- Ürün, şube ve stok kartını yönetici tutar; herkes okur
  foreach t in array array['subeler', 'urunler', 'stok'] loop
    execute format('create policy %1$s_oku on public.%1$s for select to authenticated using (public.aktif())', t);
    execute format('create policy %1$s_ekle on public.%1$s for insert to authenticated with check (public.yonetici())', t);
    execute format('create policy %1$s_guncelle on public.%1$s for update to authenticated using (public.yonetici()) with check (public.yonetici())', t);
    execute format('grant insert on public.%1$s to authenticated', t);
  end loop;
end $$;
grant update on public.subeler, public.urunler to authenticated;
grant update (raf, dot, min_adet) on public.stok to authenticated;   -- adet yalnız işlevlerle değişir
grant delete on public.subeler, public.urunler to authenticated;
create policy subeler_sil on public.subeler for delete to authenticated using (public.yonetici());
create policy urunler_sil on public.urunler for delete to authenticated using (public.yonetici());

grant insert, update on public.urun_maliyetleri to authenticated;
create policy urun_maliyetleri_oku on public.urun_maliyetleri for select to authenticated using (public.mali_yetkili());
create policy urun_maliyetleri_ekle on public.urun_maliyetleri for insert to authenticated with check (public.mali_yetkili());
create policy urun_maliyetleri_guncelle on public.urun_maliyetleri for update to authenticated using (public.mali_yetkili()) with check (public.mali_yetkili());

create policy satislar_oku on public.satislar for select to authenticated using (public.sube_gorur(sube_id));
create policy satis_maliyetleri_oku on public.satis_maliyetleri for select to authenticated using (public.mali_yetkili());
create policy transferler_oku on public.transferler for select to authenticated using (public.aktif());
create policy stok_hareketleri_oku on public.stok_hareketleri for select to authenticated using (public.aktif());

revoke all on sequence public.urun_no, public.satis_no, public.transfer_no from anon, authenticated;
grant usage on sequence public.urun_no to authenticated;

revoke all on function public.ic_hareket(uuid, uuid, text, int, text, uuid, uuid), public.ic_satis(jsonb, uuid), public.stok_acilis() from public, anon, authenticated;
revoke all on function public.sube_gorur(uuid), public.stok_isle(uuid, uuid, text, int, text), public.transfer_iste(uuid, uuid, uuid, int, text), public.transfer_ilerlet(uuid, text),
  public.satis_kaydet(jsonb), public.satis_iptal(uuid, text), public.satis_ozeti(date, date) from public, anon;
grant execute on function public.sube_gorur(uuid), public.stok_isle(uuid, uuid, text, int, text), public.transfer_iste(uuid, uuid, uuid, int, text), public.transfer_ilerlet(uuid, text),
  public.satis_kaydet(jsonb), public.satis_iptal(uuid, text), public.satis_ozeti(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Siteden randevu: şube bilen hâli (0003'tekinin yerine geçer).
-- p'ye ek: sube_id. Kapasite her şube için ayrı sayılır.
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
  v_sube     uuid;
  v_sube_say int;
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

  -- Randevu alan tek şube varsa kendiliğinden o; birden çoksa müşteri seçer; hiç şube tanımlı değilse şubesiz
  select count(*) into v_sube_say from public.subeler where aktif and randevu;
  if v_sube_say = 1 then
    select id into v_sube from public.subeler where aktif and randevu;
  elsif v_sube_say > 1 then
    select id into v_sube from public.subeler where aktif and randevu and id::text = p ->> 'sube_id';
    if v_sube is null then raise exception 'randevu_sube'; end if;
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
  perform pg_advisory_xact_lock(hashtext('randevu:' || coalesce(v_sube::text, '') || v_tarih::text || ' ' || v_saat));
  if (select count(*) from public.randevular where tarih = v_tarih and saat = v_saat and durum in ('yeni', 'onaylandi', 'geldi')
      and (v_sube is null or sube_id = v_sube or (sube_id is null and v_sube_say = 1))) >= v_kapasite then
    raise exception 'saat dolu';
  end if;

  insert into public.randevular (kaynak, tarih, saat, islemler, ad, telefon, plaka, musteri_notu, durum, sube_id)
  values ('web', v_tarih, v_saat, v_islem, trim(p ->> 'ad'), v_tel, public.plaka_duzelt(p ->> 'plaka'), nullif(trim(p ->> 'not'), ''), 'yeni', v_sube)
  returning kod into v_kod;
  return v_kod;
end $$;

-- Yalnız gün, saat, sayı döner. p_sube verilirse o şubenin dolulukları (tek şubede şubesiz kayıtlar da sayılır).
drop function if exists public.randevu_doluluk(date, int);
create or replace function public.randevu_doluluk(p_bas date, p_gun int default 14, p_sube uuid default null)
  returns table (tarih date, saat text, dolu int)
  language sql stable security definer set search_path = public as $$
  select r.tarih, r.saat, count(*)::int
  from public.randevular r
  where r.durum in ('yeni', 'onaylandi', 'geldi')
    and r.tarih >= greatest(p_bas, (now() at time zone 'Europe/Istanbul')::date)
    and r.tarih <= least(p_bas + least(greatest(coalesce(p_gun, 14), 1), 62), (now() at time zone 'Europe/Istanbul')::date + 92)
    and (p_sube is null or r.sube_id = p_sube or (r.sube_id is null and (select count(*) from public.subeler where aktif and randevu) = 1))
  group by r.tarih, r.saat
  order by r.tarih, r.saat
$$;

revoke all on function public.randevu_birak(jsonb), public.randevu_doluluk(date, int, uuid) from public;
grant execute on function public.randevu_birak(jsonb), public.randevu_doluluk(date, int, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Site içeriği: 0004'tekine randevu alınabilen şubeler eklenmiş hâli
-- ---------------------------------------------------------------------------
create or replace function public.site_icerik() returns jsonb
  language plpgsql stable security definer set search_path = public as $$
declare
  v_f     public.firma%rowtype;
  v_a     jsonb;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_d     jsonb;
begin
  select * into v_f from public.firma where id = 1;
  v_a := coalesce(v_f.ayarlar, '{}'::jsonb);
  v_d := v_a -> 'duyuru';
  return jsonb_build_object(
    'firma', jsonb_build_object('ad', v_f.ad, 'telefon', v_f.telefon, 'adres', v_f.adres, 'eposta', v_f.eposta),
    'duyuru', case
      when coalesce((v_d ->> 'aktif')::boolean, false)
       and char_length(coalesce(trim(v_d ->> 'metin'), '')) > 0
       and coalesce(nullif(v_d ->> 'baslangic', '')::date <= v_bugun, true)
       and coalesce(nullif(v_d ->> 'bitis', '')::date >= v_bugun, true)
      then jsonb_build_object('metin', trim(v_d ->> 'metin'))
    end,
    'calisma_saatleri', v_a -> 'calisma_saatleri',
    'ozel_gunler', coalesce((
      select jsonb_agg(o order by o ->> 'tarih')
      from jsonb_array_elements(coalesce(v_a -> 'ozel_gunler', '[]'::jsonb)) o
      where (o ->> 'tarih') >= v_bugun::text and (o ->> 'tarih') <= (v_bugun + 90)::text
    ), '[]'::jsonb),
    'randevu', jsonb_build_object(
      'acik', coalesce((v_a -> 'randevu' ->> 'sitede_acik')::boolean, false),
      'aralik_dk', coalesce((v_a -> 'randevu' ->> 'aralik_dk')::int, 30),
      'kapasite', coalesce((v_a -> 'randevu' ->> 'kapasite')::int, 2),
      'ileri_gun', coalesce((v_a -> 'randevu' ->> 'ileri_gun')::int, 30),
      'en_erken_saat', coalesce((v_a -> 'randevu' ->> 'en_erken_saat')::int, 2)
    ),
    'subeler', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'ad', s.ad, 'adres', s.adres, 'telefon', s.telefon) order by s.sira, s.ad)
      from public.subeler s where s.aktif and s.randevu
    ), '[]'::jsonb),
    'kampanyalar', coalesce((
      select jsonb_agg(jsonb_build_object('id', k.id, 'baslik', k.baslik, 'metin', k.metin, 'gorsel', k.gorsel, 'dugme', k.dugme, 'baglanti', k.baglanti, 'bitis', k.bitis) order by k.sira, k.olusturma desc)
      from public.kampanyalar k
      where k.yayinda and (k.baslangic is null or k.baslangic <= v_bugun) and (k.bitis is null or k.bitis >= v_bugun)
    ), '[]'::jsonb),
    'fiyatlar', coalesce((
      select jsonb_agg(jsonb_build_object('kategori', f.kategori, 'ad', f.ad, 'aciklama', f.aciklama, 'fiyat', f.fiyat, 'birim', f.birim) order by f.sira, f.ad)
      from public.fiyat_listesi f
      where f.sitede and f.aktif
    ), '[]'::jsonb),
    'fiyat_guncelleme', (select max(f.guncelleme) from public.fiyat_listesi f where f.sitede and f.aktif)
  );
end $$;

revoke all on function public.site_icerik() from public;
grant execute on function public.site_icerik() to anon, authenticated;
