-- =============================================================================
-- Managitor · 0006 uygulama içinden yönetim: firma bilgisi ve çalışan ekleme
-- 0001'den sonra, her firmada çalıştırılır. Tekrar çalıştırılabilir.
--
-- Firma bilgisi: yönetici uygulamadaki Ayarlar sayfasından değiştirir (0001'deki firma_yaz kuralı).
-- Çalışan ekleme: yönetici e-posta ve rol girer (calisan_ekle). Çalışan giriş sayfasında
-- "şifre belirle" der, e-postasına gelen kodla hesabını açar. Hesap, yalnız davet edilmiş
-- e-posta için açılabilir: davetsiz her kayıt veritabanında reddedilir.
-- service_role anahtarı gerekmez.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Firma bilgisi: uzunluk ve biçim kısıtları (eski kayıtlar denetlenmeden, yeni yazımlara uygulanır)
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'firma_ad_uzunluk') then
    alter table public.firma add constraint firma_ad_uzunluk check (char_length(trim(ad)) between 2 and 80) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'firma_unvan_uzunluk') then
    alter table public.firma add constraint firma_unvan_uzunluk check (unvan is null or char_length(unvan) <= 160) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'firma_adres_uzunluk') then
    alter table public.firma add constraint firma_adres_uzunluk check (adres is null or char_length(adres) <= 250) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'firma_telefon_bicim') then
    alter table public.firma add constraint firma_telefon_bicim check (telefon is null or telefon ~ '^[0-9 +()-]{7,20}$') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'firma_eposta_bicim') then
    alter table public.firma add constraint firma_eposta_bicim check (eposta is null or eposta ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$') not valid;
  end if;
end $$;

-- Giriş sayfasındaki firma kartı: herkese açık iletişim bilgisi (oturum açmamış kullanıcı da okur)
create or replace function public.firma_kart() returns json
  language sql stable security definer set search_path = public as $$
  select json_build_object('ad', ad, 'unvan', unvan, 'adres', adres, 'telefon', telefon, 'eposta', eposta)
  from public.firma where id = 1
$$;
revoke all on function public.firma_kart() from public;
grant execute on function public.firma_kart() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Kullanıcıların e-postası (Ayarlar'da görünür; davetle açılan hesaplarda dolu gelir)
-- ---------------------------------------------------------------------------
alter table public.profiller add column if not exists eposta text;
-- 0006'dan önce açılmış hesapların e-postası
update public.profiller p set eposta = lower(u.email) from auth.users u where u.id = p.id and p.eposta is null;

-- ---------------------------------------------------------------------------
-- Davetler: yöneticinin eklediği, henüz ilk girişini yapmamış çalışanlar
-- ---------------------------------------------------------------------------
create table if not exists public.davetler (
  id         uuid primary key default gen_random_uuid(),
  eposta     text not null unique constraint davet_eposta check (eposta = lower(eposta) and eposta ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  ad         text not null constraint davet_ad check (char_length(trim(ad)) between 2 and 80),
  rol        text not null constraint davet_rol check (rol in ('yonetici', 'tezgah', 'atolye', 'muhasebe')),
  davet_eden uuid default auth.uid(),
  olusturma  timestamptz not null default now()
);
alter table public.davetler enable row level security;
revoke all on public.davetler from anon, authenticated;
grant select, delete on public.davetler to authenticated;   -- ekleme yalnız calisan_ekle() ile

drop policy if exists davet_oku on public.davetler;
create policy davet_oku on public.davetler for select to authenticated using (public.yonetici());
drop policy if exists davet_sil on public.davetler;
create policy davet_sil on public.davetler for delete to authenticated using (public.yonetici());

-- ---------------------------------------------------------------------------
-- Çalışan ekle (yalnız yönetici).
-- E-postanın hesabı zaten varsa profili hemen açılır ('eklendi'); yoksa davet yazılır ('davet').
-- ---------------------------------------------------------------------------
create or replace function public.calisan_ekle(p_eposta text, p_ad text, p_rol text) returns text
  language plpgsql security definer set search_path = public as $$
declare
  e text := lower(trim(coalesce(p_eposta, '')));
  a text := trim(coalesce(p_ad, ''));
  u uuid;
begin
  if not public.yonetici() then
    raise exception 'yalniz_yonetici' using errcode = '42501';
  end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'gecersiz_eposta'; end if;
  if char_length(a) not between 2 and 80 then raise exception 'gecersiz_ad'; end if;
  if p_rol is null or p_rol not in ('yonetici', 'tezgah', 'atolye', 'muhasebe') then raise exception 'gecersiz_rol'; end if;

  select id into u from auth.users where lower(email) = e limit 1;
  if u is not null then
    if u = auth.uid() then raise exception 'kendi_hesabi'; end if;
    insert into public.profiller (id, ad, rol, aktif, eposta) values (u, a, p_rol, true, e)
      on conflict (id) do update set ad = excluded.ad, rol = excluded.rol, aktif = true, eposta = excluded.eposta;
    delete from public.davetler where eposta = e;
    return 'eklendi';
  end if;

  insert into public.davetler (eposta, ad, rol, davet_eden) values (e, a, p_rol, auth.uid())
    on conflict (eposta) do update set ad = excluded.ad, rol = excluded.rol, davet_eden = excluded.davet_eden, olusturma = now();
  return 'davet';
end $$;
revoke all on function public.calisan_ekle(text, text, text) from public, anon;
grant execute on function public.calisan_ekle(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Yeni hesap açılırken: davet varsa profil açılır, davet silinir; davet yoksa hesap açılmaz.
-- (Supabase'de "Allow new users to sign up" açık, "Confirm email" açık olmalı — supabase/README.md)
-- ---------------------------------------------------------------------------
create or replace function public.davetli_hesap() returns trigger
  language plpgsql security definer set search_path = public as $$
declare
  d public.davetler;
begin
  select * into d from public.davetler where eposta = lower(new.email);
  if not found then
    raise exception 'davet_yok' using hint = 'Bu e-posta için Managitor''da davet yok.';
  end if;
  insert into public.profiller (id, ad, rol, aktif, eposta) values (new.id, d.ad, d.rol, true, d.eposta)
    on conflict (id) do nothing;
  delete from public.davetler where id = d.id;
  return new;
end $$;
revoke all on function public.davetli_hesap() from public, anon, authenticated;

drop trigger if exists davetli_hesap on auth.users;
create trigger davetli_hesap after insert on auth.users for each row execute function public.davetli_hesap();
