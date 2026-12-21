-- =============================================================================
-- Managitor · 0005 siparişler ve maliyet yetkisi
-- 0001 ve 0003'ten sonra çalıştırılır. Tekrar çalıştırılabilir.
--
-- mali_yetkili(): alış fiyatı ve kârı yalnız yönetici ve muhasebe görür (0007 kullanır).
-- =============================================================================

create or replace function public.mali_yetkili() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiller where id = auth.uid() and aktif and rol in ('yonetici', 'muhasebe'))
$$;
revoke all on function public.mali_yetkili() from public, anon;
grant execute on function public.mali_yetkili() to authenticated;

-- ---------------------------------------------------------------------------
-- Siparişler: stokta olmayan ürün müşteri için tedarikçiden istenir.
-- kalemler: [{ ad, adet }]
-- bekliyor → geldi (gelis_tarihi; müşteriye haber verilince bildirim_tarihi) → teslim (teslim_tarihi)
-- ---------------------------------------------------------------------------
create sequence if not exists public.siparis_no;

create table if not exists public.siparisler (
  id              uuid primary key default gen_random_uuid(),
  kod             text not null unique default ('SP-' || lpad(nextval('public.siparis_no')::text, 5, '0')),
  musteri_id      uuid references public.musteriler (id) on delete set null,
  arac_id         uuid references public.araclar (id) on delete set null,
  teklif_id       uuid references public.teklifler (id) on delete set null,
  ad              text not null check (char_length(trim(ad)) >= 2),
  telefon         text not null check (telefon ~ '^[1-9][0-9]{9}$'),
  plaka           text check (plaka is null or plaka ~ '^[0-9]{2} [A-Z]{1,3} [0-9]{2,5}$'),
  kalemler        jsonb not null default '[]'::jsonb constraint siparis_kalem check (jsonb_typeof(kalemler) = 'array' and jsonb_array_length(kalemler) between 1 and 40),
  tedarikci       text check (tedarikci is null or char_length(tedarikci) <= 120),
  siparis_tarihi  date not null default ((now() at time zone 'Europe/Istanbul')::date),
  beklenen_tarih  date,
  durum           text not null default 'bekliyor' check (durum in ('bekliyor', 'geldi', 'teslim', 'iptal')),
  gelis_tarihi    date,
  bildirim_tarihi timestamptz,
  teslim_tarihi   date,
  kapora          numeric(12, 2) check (kapora is null or kapora >= 0),
  notlar          text check (notlar is null or char_length(notlar) <= 1000),
  olusturan       uuid default auth.uid() references public.profiller (id) on delete set null,
  olusturma       timestamptz not null default now(),
  guncelleme      timestamptz not null default now(),
  guncelleyen     uuid,
  constraint siparis_tarih check (beklenen_tarih is null or beklenen_tarih >= siparis_tarihi),
  constraint siparis_gelis check (durum not in ('geldi', 'teslim') or gelis_tarihi is not null),
  constraint siparis_teslim check (durum <> 'teslim' or teslim_tarihi is not null)
);
create index if not exists siparisler_durum_i on public.siparisler (durum, siparis_tarihi);
create index if not exists siparisler_musteri_i on public.siparisler (musteri_id);
create index if not exists siparisler_teklif_i on public.siparisler (teklif_id);

-- Aranacaklar: "sipariş geldi" konusu
alter table public.aramalar drop constraint if exists aramalar_konu_check;
alter table public.aramalar add constraint aramalar_konu_check check (konu in ('hatirlatma', 'siparis', 'teklif', 'aku', 'mevsim', 'gelmeyen'));

-- Müşteri kartındaki muhasebe cari kodu (cari takipte eşleşme için)
alter table public.musteriler drop constraint if exists musteriler_cari_kodu_check;
alter table public.musteriler add constraint musteriler_cari_kodu_check check (mikro_cari_kodu is null or char_length(mikro_cari_kodu) between 1 and 40);
create index if not exists musteriler_cari_kodu_i on public.musteriler (mikro_cari_kodu) where mikro_cari_kodu is not null;

-- ---------------------------------------------------------------------------
-- Damga, yetki, RLS: aktif kullanıcı okur/ekler/günceller, yönetici siler
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
  kim text;
begin
  foreach t in array array['siparisler'] loop
    kim := 'public.aktif()';
    execute format('drop trigger if exists %1$s_damga on public.%1$s', t);
    execute format('create trigger %1$s_damga before update on public.%1$s for each row execute function public.damga()', t);
    execute format('revoke all on public.%1$s from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%1$s to authenticated', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists %1$s_oku on public.%1$s', t);
    execute format('drop policy if exists %1$s_ekle on public.%1$s', t);
    execute format('drop policy if exists %1$s_guncelle on public.%1$s', t);
    execute format('drop policy if exists %1$s_sil on public.%1$s', t);
    execute format('create policy %1$s_oku on public.%1$s for select to authenticated using (%2$s)', t, kim);
    execute format('create policy %1$s_ekle on public.%1$s for insert to authenticated with check (%2$s)', t, kim);
    execute format('create policy %1$s_guncelle on public.%1$s for update to authenticated using (%2$s) with check (%2$s)', t, kim);
    execute format('create policy %1$s_sil on public.%1$s for delete to authenticated using (public.yonetici())', t);
  end loop;
end $$;

revoke all on sequence public.siparis_no from anon;
grant usage on sequence public.siparis_no to authenticated;
