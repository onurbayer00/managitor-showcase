-- =============================================================================
-- Managitor · 0002 lastik & akü paketi
-- Akü test ve garanti kaydı, lastik oteli. 0001'den sonra çalıştırılır.
-- Tekrar çalıştırılabilir.
-- =============================================================================

create sequence if not exists public.aku_test_no;
create sequence if not exists public.lastik_oteli_no;

-- ---------------------------------------------------------------------------
-- Akü testleri. Garanti başvurusunda ölçümler zorunlu; garanti reddi gerekçesiz kaydedilemez.
-- saglik: SOH (%), sarj: SOC (%), test cihazının çıktısından
-- ---------------------------------------------------------------------------
create table if not exists public.aku_testleri (
  id             uuid primary key default gen_random_uuid(),
  kod            text not null unique default ('AT-' || lpad(nextval('public.aku_test_no')::text, 5, '0')),
  musteri_id     uuid references public.musteriler (id) on delete set null,
  arac_id        uuid references public.araclar (id) on delete set null,
  plaka          text check (plaka is null or plaka ~ '^[0-9]{2} [A-Z]{1,3} [0-9]{2,5}$'),
  aku_marka      text not null default 'İnci Akü',
  aku_model      text,
  kapasite_ah    int check (kapasite_ah is null or kapasite_ah between 10 and 400),
  nominal_cca    int check (nominal_cca is null or nominal_cca between 50 and 3000),
  voltaj         numeric(4, 2) check (voltaj is null or voltaj between 0 and 30),
  olculen_cca    int check (olculen_cca is null or olculen_cca between 0 and 3000),
  saglik         int check (saglik is null or saglik between 0 and 100),
  sarj           int check (sarj is null or sarj between 0 and 100),
  sarj_sistemi   text check (sarj_sistemi is null or sarj_sistemi in ('normal', 'dusuk', 'yuksek')),
  sonuc          text not null check (sonuc in ('iyi', 'sarj', 'degistir', 'arizali')),
  garanti        boolean not null default false,
  fatura_no      text,
  satis_tarihi   date,
  garanti_karari text check (garanti_karari is null or garanti_karari in ('beklemede', 'degisim', 'kabul_edilmedi')),
  aciklama       text,
  test_eden      uuid references public.profiller (id) on delete set null,
  test_tarihi    timestamptz not null default now(),
  olusturma      timestamptz not null default now(),
  guncelleme     timestamptz not null default now(),
  guncelleyen    uuid,
  constraint garantide_olcum_zorunlu check (not garanti or (voltaj is not null and olculen_cca is not null and saglik is not null)),
  constraint red_gerekcesiz_olmaz check (garanti_karari is distinct from 'kabul_edilmedi' or char_length(coalesce(trim(aciklama), '')) >= 10)
);
create index if not exists aku_testleri_tarih_i on public.aku_testleri (test_tarihi desc);
create index if not exists aku_testleri_musteri_i on public.aku_testleri (musteri_id);

-- ---------------------------------------------------------------------------
-- Lastik oteli: müşterinin mevsimlik lastikleri depoda
-- dis_derinligi: mm, lastik başına (ör. {6.5,6.4,5.9,6.0}); dot: lastik başına üretim kodu (ör. {2323,2323,1823,1823})
-- ---------------------------------------------------------------------------
create table if not exists public.lastik_oteli (
  id                uuid primary key default gen_random_uuid(),
  kod               text not null unique default ('LO-' || lpad(nextval('public.lastik_oteli_no')::text, 4, '0')),
  musteri_id        uuid references public.musteriler (id) on delete set null,
  arac_id           uuid references public.araclar (id) on delete set null,
  plaka             text not null check (plaka ~ '^[0-9]{2} [A-Z]{1,3} [0-9]{2,5}$'),
  ebat              text not null,
  marka             text,
  adet              int not null default 4 check (adet between 1 and 10),
  mevsim            text not null check (mevsim in ('yaz', 'kis', 'dort_mevsim')),
  jantli            boolean not null default false,
  dis_derinligi     numeric(3, 1)[],
  dot               text[],
  raf               text,
  durum             text not null default 'depoda' check (durum in ('depoda', 'teslim')),
  giris_tarihi      date not null default current_date,
  teslim_tarihi     date,
  hatirlatma_tarihi date,
  notlar            text,
  olusturma         timestamptz not null default now(),
  guncelleme        timestamptz not null default now(),
  guncelleyen       uuid,
  constraint teslimde_tarih check (durum <> 'teslim' or teslim_tarihi is not null)
);
create index if not exists lastik_oteli_durum_i on public.lastik_oteli (durum, giris_tarihi desc);
create index if not exists lastik_oteli_plaka_i on public.lastik_oteli (plaka);

-- ---------------------------------------------------------------------------
-- Damga, yetki, RLS (0001 ile aynı kurallar)
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['aku_testleri', 'lastik_oteli'] loop
    execute format('drop trigger if exists %1$s_damga on public.%1$s', t);
    execute format('create trigger %1$s_damga before update on public.%1$s for each row execute function public.damga()', t);
    execute format('revoke all on public.%1$s from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%1$s to authenticated', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists %1$s_oku on public.%1$s', t);
    execute format('create policy %1$s_oku on public.%1$s for select to authenticated using (public.aktif())', t);
    execute format('drop policy if exists %1$s_ekle on public.%1$s', t);
    execute format('create policy %1$s_ekle on public.%1$s for insert to authenticated with check (public.aktif())', t);
    execute format('drop policy if exists %1$s_guncelle on public.%1$s', t);
    execute format('create policy %1$s_guncelle on public.%1$s for update to authenticated using (public.aktif()) with check (public.aktif())', t);
    execute format('drop policy if exists %1$s_sil on public.%1$s', t);
    execute format('create policy %1$s_sil on public.%1$s for delete to authenticated using (public.yonetici())', t);
  end loop;
end $$;

revoke all on sequence public.aku_test_no, public.lastik_oteli_no from anon;
grant usage on sequence public.aku_test_no, public.lastik_oteli_no to authenticated;
