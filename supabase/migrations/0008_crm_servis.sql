-- =============================================================================
-- Managitor · 0008 müşteri görüşmeleri, sadakat özeti, servis iş emirleri
-- 0007'den sonra çalıştırılır. Tekrar çalıştırılabilir.
-- Sadakat seviyeleri ve avantajları firma.ayarlar içinde durur (CRM ve sadakat → Seviyeleri düzenle).
-- =============================================================================

create table if not exists public.gorusmeler (
  id          uuid primary key default gen_random_uuid(),
  musteri_id  uuid not null constraint gorusme_musteri references public.musteriler (id) on delete cascade,
  tur         text not null default 'not' check (tur in ('telefon', 'ziyaret', 'whatsapp', 'eposta', 'not')),
  metin       text not null constraint gorusme_metin check (char_length(trim(metin)) between 3 and 1000),
  yapan       uuid default auth.uid() references public.profiller (id) on delete set null,
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid
);
create index if not exists gorusmeler_musteri_i on public.gorusmeler (musteri_id, olusturma desc);

-- ---------------------------------------------------------------------------
-- İş emirleri. kalemler: [{ tip: 'parca' | 'iscilik', ad, adet, birim, fiyat, iskonto, kdv, parca_no }], fiyat KDV dahil
-- Teslim yalnız is_emri_teslim() ile: ödeme alınır ve günlük satışa yazılır.
-- ---------------------------------------------------------------------------
create sequence if not exists public.is_emri_no;

create table if not exists public.is_emirleri (
  id                   uuid primary key default gen_random_uuid(),
  kod                  text not null unique default ('IE-' || lpad(nextval('public.is_emri_no')::text, 5, '0')),
  musteri_id           uuid references public.musteriler (id) on delete set null,
  arac_id              uuid references public.araclar (id) on delete set null,
  randevu_id           uuid references public.randevular (id) on delete set null,
  ad                   text not null check (char_length(trim(ad)) >= 2),
  telefon              text check (telefon is null or telefon ~ '^[1-9][0-9]{9}$'),
  plaka                text not null check (plaka ~ '^[0-9]{2} [A-Z]{1,3} [0-9]{2,5}$'),
  marka                text check (marka is null or char_length(marka) <= 60),
  model                text check (model is null or char_length(model) <= 60),
  km                   int check (km is null or km between 0 and 5000000),
  sikayet              text not null constraint is_emri_sikayet check (char_length(trim(sikayet)) between 3 and 1000),
  durum                text not null default 'kabul' check (durum in ('kabul', 'islemde', 'parca', 'hazir', 'teslim', 'iptal')),
  teknisyen            text check (teknisyen is null or char_length(teknisyen) <= 80),
  tahmini              timestamptz,
  kalemler             jsonb not null default '[]'::jsonb check (jsonb_typeof(kalemler) = 'array' and jsonb_array_length(kalemler) <= 80),
  toplam               numeric(12, 2) not null default 0 check (toplam >= 0),
  kontrol              jsonb not null default '{}'::jsonb,
  notlar               text check (notlar is null or char_length(notlar) <= 2000),
  sonraki_bakim_km     int check (sonraki_bakim_km is null or sonraki_bakim_km between 0 and 5000000),
  sonraki_bakim_tarihi date,
  teslim_tarihi        timestamptz,
  satis_id             uuid references public.satislar (id) on delete set null,
  acan                 uuid default auth.uid() references public.profiller (id) on delete set null,
  olusturma            timestamptz not null default now(),
  guncelleme           timestamptz not null default now(),
  guncelleyen          uuid,
  constraint is_emri_teslim_tarihi check (durum <> 'teslim' or teslim_tarihi is not null)
);
create index if not exists is_emirleri_durum_i on public.is_emirleri (durum, olusturma desc);
create index if not exists is_emirleri_musteri_i on public.is_emirleri (musteri_id);

do $$
declare t text;
begin
  foreach t in array array['gorusmeler', 'is_emirleri'] loop
    execute format('drop trigger if exists %1$s_damga on public.%1$s', t);
    execute format('create trigger %1$s_damga before update on public.%1$s for each row execute function public.damga()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('revoke all on public.%1$s from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%1$s to authenticated', t);
    execute format('drop policy if exists %1$s_oku on public.%1$s', t);
    execute format('create policy %1$s_oku on public.%1$s for select to authenticated using (public.aktif())', t);
    execute format('drop policy if exists %1$s_ekle on public.%1$s', t);
    execute format('drop policy if exists %1$s_guncelle on public.%1$s', t);
    execute format('drop policy if exists %1$s_sil on public.%1$s', t);
    execute format('create policy %1$s_sil on public.%1$s for delete to authenticated using (public.yonetici())', t);
  end loop;
end $$;
create policy gorusmeler_ekle on public.gorusmeler for insert to authenticated with check (public.aktif());
create policy gorusmeler_guncelle on public.gorusmeler for update to authenticated using (public.aktif()) with check (public.aktif());
-- Teslim edilmiş iş emri değişmez; teslim durumuna elle geçilemez (satış kaydı atlanmasın)
create policy is_emirleri_ekle on public.is_emirleri for insert to authenticated with check (public.aktif() and durum <> 'teslim' and satis_id is null);
create policy is_emirleri_guncelle on public.is_emirleri for update to authenticated using (public.aktif() and durum <> 'teslim') with check (public.aktif() and durum <> 'teslim' and satis_id is null);

revoke all on sequence public.is_emri_no from anon;
grant usage on sequence public.is_emri_no to authenticated;

create or replace function public.is_emri_teslim(p_id uuid, p_odeme text) returns public.is_emirleri
  language plpgsql security definer set search_path = public as $$
declare
  v_e    public.is_emirleri;
  v_s    public.satislar;
  v_sube uuid;
begin
  if not public.aktif() then raise exception 'row-level security' using errcode = '42501'; end if;
  select * into v_e from public.is_emirleri where id = p_id for update;
  if not found then raise exception 'Kayıt bulunamadı.'; end if;
  if v_e.durum in ('teslim', 'iptal') then raise exception 'is_emri_kapali'; end if;
  if jsonb_array_length(v_e.kalemler) > 0 and v_e.toplam > 0 then
    select coalesce((select sube_id from public.profiller where id = auth.uid()), (select id from public.subeler where aktif order by sira, ad limit 1)) into v_sube;
    v_s := public.ic_satis(jsonb_build_object(
      'sube_id', v_sube, 'musteri_id', v_e.musteri_id, 'ad', v_e.ad, 'telefon', v_e.telefon, 'plaka', v_e.plaka, 'odeme', p_odeme,
      'kalemler', (select jsonb_agg((k - 'tip' - 'parca_no' - 'urun_id') || '{"grup":"servis"}'::jsonb) from jsonb_array_elements(v_e.kalemler) k)), v_e.id);
  end if;
  update public.is_emirleri set durum = 'teslim', teslim_tarihi = now(), satis_id = v_s.id where id = p_id returning * into v_e;
  return v_e;
end $$;

-- ---------------------------------------------------------------------------
-- Müşteri başına: son 24 ayda gelinen farklı gün (ziyaret), son geliş, son 12 ayın alışverişi ve satış sayısı.
-- Bütün şubeler birlikte sayılır; satış satırlarının kendisi dönmez.
-- ---------------------------------------------------------------------------
create or replace function public.musteri_ozeti()
  returns table (musteri_id uuid, son date, harcama numeric, satis int, ziyaret int)
  language sql stable security definer set search_path = public as $$
  with b as (select (now() at time zone 'Europe/Istanbul')::date as bugun),
  gelis as (
    select r.musteri_id, r.tarih as gun from public.randevular r where r.durum = 'geldi'
    union all select a.musteri_id, (a.test_tarihi at time zone 'Europe/Istanbul')::date from public.aku_testleri a
    union all select l.musteri_id, l.giris_tarihi from public.lastik_oteli l
    union all select l.musteri_id, l.teslim_tarihi from public.lastik_oteli l
    union all select s.musteri_id, s.teslim_tarihi from public.siparisler s where s.durum = 'teslim'
    union all select s.musteri_id, s.tarih from public.satislar s where not s.iptal
  ), g as (
    select gelis.musteri_id, max(gun) as son, count(distinct gun) filter (where gun >= b.bugun - 731)::int as ziyaret
    from gelis, b where gelis.musteri_id is not null and gun is not null and gun <= b.bugun group by 1
  ), h as (
    select s.musteri_id, sum(s.toplam) as harcama, count(*)::int as satis
    from public.satislar s, b where s.musteri_id is not null and not s.iptal and s.tarih >= b.bugun - 365 group by 1
  )
  select g.musteri_id, g.son, coalesce(h.harcama, 0), coalesce(h.satis, 0), g.ziyaret
  from g left join h using (musteri_id) where public.aktif()
$$;

revoke all on function public.is_emri_teslim(uuid, text), public.musteri_ozeti() from public, anon;
grant execute on function public.is_emri_teslim(uuid, text), public.musteri_ozeti() to authenticated;
