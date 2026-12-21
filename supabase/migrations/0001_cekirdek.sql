-- =============================================================================
-- Managitor · 0001 çekirdek şema
-- Her firmanın KENDİ Supabase projesine aynen uygulanır (firma başına ayrı veritabanı).
-- Tekrar çalıştırılabilir: var olanı bozmaz.
-- Supabase → SQL Editor'e yapıştırıp çalıştırın.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Firma bilgisi (tek satır)
-- ---------------------------------------------------------------------------
create table if not exists public.firma (
  id         int primary key default 1 check (id = 1),
  ad         text not null,
  unvan      text,
  adres      text,
  telefon    text,
  eposta     text,
  ayarlar    jsonb not null default '{}'::jsonb,
  guncelleme timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Kullanıcı profilleri. Kullanıcı Supabase Auth'ta açılır, profili yönetici ekler.
-- Roller: yonetici · tezgah (satış/karşılama) · atolye (usta) · muhasebe
-- ---------------------------------------------------------------------------
create table if not exists public.profiller (
  id        uuid primary key references auth.users(id) on delete cascade,
  ad        text not null check (char_length(trim(ad)) >= 2),
  rol       text not null default 'tezgah' check (rol in ('yonetici', 'tezgah', 'atolye', 'muhasebe')),
  aktif     boolean not null default true,
  olusturma timestamptz not null default now()
);

create or replace function public.aktif() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiller where id = auth.uid() and aktif)
$$;

create or replace function public.yonetici() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiller where id = auth.uid() and aktif and rol = 'yonetici')
$$;

-- Kayıtlarda son güncelleme zamanı ve kimin güncellediği
create or replace function public.damga() returns trigger
  language plpgsql as $$
begin
  new.guncelleme := now();
  new.guncelleyen := auth.uid();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Müşteriler ve araçlar
-- telefon: 10 hane, başında 0 yok (5321234567, 2324575120)
-- plaka:   "35 ABC 123" biçiminde, büyük harf, tek boşluk
-- ---------------------------------------------------------------------------
create table if not exists public.musteriler (
  id              uuid primary key default gen_random_uuid(),
  ad              text not null check (char_length(trim(ad)) >= 2),
  tur             text not null default 'bireysel' check (tur in ('bireysel', 'kurumsal', 'bayi')),
  telefon         text check (telefon is null or telefon ~ '^[1-9][0-9]{9}$'),
  eposta          text check (eposta is null or eposta ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  vergi_no        text,
  mikro_cari_kodu text,   -- Mikro bağlantısı kurulunca doldurulur
  notlar          text,
  olusturma       timestamptz not null default now(),
  guncelleme      timestamptz not null default now(),
  guncelleyen     uuid
);
create index if not exists musteriler_telefon_i on public.musteriler (telefon);
create index if not exists musteriler_ad_i on public.musteriler (lower(ad));

create table if not exists public.araclar (
  id           uuid primary key default gen_random_uuid(),
  musteri_id   uuid references public.musteriler (id) on delete set null,
  plaka        text not null unique check (plaka ~ '^[0-9]{2} [A-Z]{1,3} [0-9]{2,5}$'),
  marka        text,
  model        text,
  yil          int check (yil is null or yil between 1950 and 2100),
  lastik_ebadi text,
  aku_tipi     text,
  notlar       text,
  olusturma    timestamptz not null default now(),
  guncelleme   timestamptz not null default now(),
  guncelleyen  uuid
);
create index if not exists araclar_musteri_i on public.araclar (musteri_id);

-- ---------------------------------------------------------------------------
-- Talepler: web sitesi, WhatsApp, telefon ve tezgâhtan gelen fiyat/randevu istekleri
-- ---------------------------------------------------------------------------
create table if not exists public.talepler (
  id          uuid primary key default gen_random_uuid(),
  kod         text not null unique default ('T-' || upper(substr(md5(gen_random_uuid()::text), 1, 6))),
  kaynak      text not null default 'web' check (kaynak in ('web', 'whatsapp', 'telefon', 'tezgah')),
  konu        text not null check (konu in ('lastik', 'aku', 'servis', 'jant', 'lastik_oteli', 'diger')),
  ad          text not null check (char_length(trim(ad)) >= 2),
  telefon     text not null check (telefon ~ '^[1-9][0-9]{9}$'),
  plaka       text check (plaka is null or plaka ~ '^[0-9]{2} [A-Z]{1,3} [0-9]{2,5}$'),
  ayrinti     jsonb not null default '{}'::jsonb,  -- ebat, adet, mevsim, marka tercihi, araç…
  mesaj       text check (mesaj is null or char_length(mesaj) <= 1000),
  durum       text not null default 'yeni' check (durum in ('yeni', 'ulasildi', 'teklif', 'kazanildi', 'kaybedildi')),
  sonuc_notu  text,
  atanan      uuid references public.profiller (id) on delete set null,
  musteri_id  uuid references public.musteriler (id) on delete set null,
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid
);
create index if not exists talepler_durum_i on public.talepler (durum, olusturma desc);

-- "35abc123", "35 abc 123" → "35 ABC 123". Biçime uymazsa null.
create or replace function public.plaka_duzelt(p text) returns text
  language sql immutable as $$
  select case
    when m is null then null
    else m[1] || ' ' || m[2] || ' ' || m[3]
  end
  from (select regexp_match(upper(regexp_replace(coalesce(p, ''), '\s', '', 'g')), '^([0-9]{2})([A-Z]{1,3})([0-9]{2,5})$') as m) x
$$;

-- Web sitesinden talep bırakma. Ziyaretçi (anon) tabloya doğrudan yazamaz, yalnız bu fonksiyonu çağırır.
create or replace function public.talep_birak(p jsonb) returns text
  language plpgsql security definer set search_path = public as $$
declare
  v_tel  text := regexp_replace(coalesce(p ->> 'telefon', ''), '\D', '', 'g');
  v_kod  text;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'gecersiz istek'; end if;
  if coalesce((p ->> 'kvkk')::boolean, false) is not true then raise exception 'kvkk onayı gerekli'; end if;
  if v_tel ~ '^0' then v_tel := substr(v_tel, 2); end if;
  if v_tel ~ '^90[0-9]{10}$' then v_tel := substr(v_tel, 3); end if;
  if v_tel !~ '^[1-9][0-9]{9}$' then raise exception 'telefon geçersiz'; end if;
  if (select count(*) from public.talepler where telefon = v_tel and olusturma > now() - interval '24 hours') >= 3 then
    raise exception 'çok fazla talep: aynı telefon';
  end if;
  if (select count(*) from public.talepler where kaynak = 'web' and olusturma > now() - interval '1 hour') >= 60 then
    raise exception 'çok fazla talep: site';
  end if;
  insert into public.talepler (kaynak, konu, ad, telefon, plaka, ayrinti, mesaj)
  values (
    'web',
    coalesce(p ->> 'konu', 'diger'),
    trim(p ->> 'ad'),
    v_tel,
    public.plaka_duzelt(p ->> 'plaka'),
    coalesce(p -> 'ayrinti', '{}'::jsonb),
    nullif(trim(p ->> 'mesaj'), '')
  )
  returning kod into v_kod;
  return v_kod;
end $$;

-- ---------------------------------------------------------------------------
-- Damga tetikleyicileri
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['musteriler', 'araclar', 'talepler'] loop
    execute format('drop trigger if exists %1$s_damga on public.%1$s', t);
    execute format('create trigger %1$s_damga before update on public.%1$s for each row execute function public.damga()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Yetkiler ve satır güvenliği (RLS)
-- Ziyaretçi (anon): hiçbir tabloya erişemez, yalnız talep_birak().
-- Giriş yapmış ve AKTİF profili olan kullanıcı: okur, ekler, günceller.
-- Silme: yalnız yönetici.
-- ---------------------------------------------------------------------------
revoke all on public.firma, public.profiller, public.musteriler, public.araclar, public.talepler from anon;
revoke all on public.firma, public.profiller, public.musteriler, public.araclar, public.talepler from authenticated;
grant select, insert, update, delete on public.musteriler, public.araclar, public.talepler to authenticated;
grant select, update on public.firma to authenticated;
grant select, insert, update on public.profiller to authenticated;

revoke all on function public.talep_birak(jsonb) from public;
grant execute on function public.talep_birak(jsonb) to anon, authenticated;
-- Supabase yeni fonksiyonlara anon'a da varsayılan çalıştırma izni verir; açıkça kapatılır.
revoke all on function public.aktif(), public.yonetici(), public.damga(), public.plaka_duzelt(text) from public, anon;
grant execute on function public.aktif(), public.yonetici(), public.plaka_duzelt(text) to authenticated;

alter table public.firma      enable row level security;
alter table public.profiller  enable row level security;
alter table public.musteriler enable row level security;
alter table public.araclar    enable row level security;
alter table public.talepler   enable row level security;

drop policy if exists firma_oku on public.firma;
create policy firma_oku on public.firma for select to authenticated using (public.aktif());
drop policy if exists firma_yaz on public.firma;
create policy firma_yaz on public.firma for update to authenticated using (public.yonetici()) with check (public.yonetici());

-- Herkes kendi profilini görür (pasif olsa bile, girişte "hesabınız kapalı" diyebilmek için); aktifler hepsini görür.
drop policy if exists profil_oku on public.profiller;
create policy profil_oku on public.profiller for select to authenticated using (id = auth.uid() or public.aktif());
drop policy if exists profil_ekle on public.profiller;
create policy profil_ekle on public.profiller for insert to authenticated with check (public.yonetici());
drop policy if exists profil_guncelle on public.profiller;
create policy profil_guncelle on public.profiller for update to authenticated using (public.yonetici()) with check (public.yonetici());

do $$
declare t text;
begin
  foreach t in array array['musteriler', 'araclar', 'talepler'] loop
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
