-- =============================================================================
-- Managitor · 0004 web sitesi paketi
-- Kampanyalar, görsel kovası ve sitenin okuduğu site_icerik() fonksiyonu.
-- 0001 ve 0003'ten sonra çalıştırılır (fiyat listesi 0003'te). Tekrar çalıştırılabilir.
--
-- Duyuru bandı, çalışma saatleri, özel günler ve randevu ayarları firma.ayarlar
-- alanında durur (0001); yalnız yönetici değiştirir.
-- =============================================================================

create table if not exists public.kampanyalar (
  id          uuid primary key default gen_random_uuid(),
  baslik      text not null check (char_length(trim(baslik)) between 3 and 80),
  metin       text check (metin is null or char_length(metin) <= 400),
  gorsel      text check (gorsel is null or gorsel ~ '^https://'),
  dugme       text not null default 'yok' check (dugme in ('yok', 'randevu', 'whatsapp', 'baglanti')),
  baglanti    text check (baglanti is null or baglanti ~ '^https://[^\s]+\.[^\s]+'),
  baslangic   date,
  bitis       date,
  yayinda     boolean not null default false,
  sira        int not null default 0,
  olusturma   timestamptz not null default now(),
  guncelleme  timestamptz not null default now(),
  guncelleyen uuid,
  constraint kampanya_tarih check (bitis is null or baslangic is null or bitis >= baslangic),
  constraint kampanya_baglanti check (dugme <> 'baglanti' or baglanti is not null)
);

drop trigger if exists kampanyalar_damga on public.kampanyalar;
create trigger kampanyalar_damga before update on public.kampanyalar for each row execute function public.damga();

revoke all on public.kampanyalar from anon, authenticated;
grant select, insert, update, delete on public.kampanyalar to authenticated;
alter table public.kampanyalar enable row level security;
drop policy if exists kampanyalar_oku on public.kampanyalar;
create policy kampanyalar_oku on public.kampanyalar for select to authenticated using (public.aktif());
drop policy if exists kampanyalar_ekle on public.kampanyalar;
create policy kampanyalar_ekle on public.kampanyalar for insert to authenticated with check (public.yonetici());
drop policy if exists kampanyalar_guncelle on public.kampanyalar;
create policy kampanyalar_guncelle on public.kampanyalar for update to authenticated using (public.yonetici()) with check (public.yonetici());
drop policy if exists kampanyalar_sil on public.kampanyalar;
create policy kampanyalar_sil on public.kampanyalar for delete to authenticated using (public.yonetici());

-- ---------------------------------------------------------------------------
-- Görseller: herkese açık "site" kovası (yalnız okuma herkese açık).
-- Yükleme ve silme yalnız yönetici. En fazla 1 MB, yalnız WebP/JPEG/PNG.
-- (Supabase dışındaki deneme ortamında storage şeması yoksa atlanır.)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('site', 'site', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
    on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

    drop policy if exists site_gorsel_yukle on storage.objects;
    create policy site_gorsel_yukle on storage.objects for insert to authenticated with check (bucket_id = 'site' and public.yonetici());
    drop policy if exists site_gorsel_guncelle on storage.objects;
    create policy site_gorsel_guncelle on storage.objects for update to authenticated using (bucket_id = 'site' and public.yonetici()) with check (bucket_id = 'site' and public.yonetici());
    drop policy if exists site_gorsel_sil on storage.objects;
    create policy site_gorsel_sil on storage.objects for delete to authenticated using (bucket_id = 'site' and public.yonetici());
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Sitenin okuduğu içerik. Ziyaretçi (anon) tablolara erişemez; yalnız bu fonksiyon
-- yayındaki içeriği döndürür: duyuru (açıksa ve tarih aralığındaysa), çalışma saatleri,
-- önümüzdeki 90 günün özel günleri, siteden randevu ayarları, yayındaki kampanyalar,
-- sitede gösterilen fiyatlar ve fiyatların son güncellenme zamanı.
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
