/* ==========================================================================
   Tek veri arayüzü. Modüller yalnız bunu kullanır; arkada ya firmanın Supabase
   projesi ya da tarayıcıda çalışan demo veri vardır.

   listele(tablo, { sec, esit, icinde, ara, aralik, sirala, limit })
   getir(tablo, id, sec) · ekle(tablo, kayit, sec) · guncelle(tablo, id, alanlar, sec) · sil(tablo, id)
   say(tablo, { esit })
   hepsi(tablo, { sec, esit }) — sınır olmadan bütün kayıtlar (toplu aktarımda karşılaştırma için)
   ekleCok(tablo, kayitlar, ilerleme) → { eklenen, hatalar } — 200'lük parçalarla; parça hata verirse satır satır
   cagir(islev, argumanlar) — veritabanı işlevi (firma_kart, calisan_ekle)
   dosyaYukle(kova, ad, blob) → herkese açık adres · dosyaSil(kova, adres)

   sec: "*, musteri:musteriler(id,ad,telefon)" — ilişki adı + "_id" alanı üzerinden bağlanır;
        alan adı farklıysa "personel:profiller!test_eden(id,ad)" (PostgREST ipucu sözdizimi).
   ========================================================================== */

import { DEMO_SURUM, demoTohum } from './demo-veri'
import { demoIslevler } from './demo-islevler'
import { gunISO } from './bicim'

const dinleyiciler = new Set()
export const degisinceHaberVer = (f) => (dinleyiciler.add(f), () => dinleyiciler.delete(f))
const haberVer = (tablo) => dinleyiciler.forEach((f) => f(tablo))

const aramaTemizle = (s) => String(s).replace(/[,()%*\\]/g, ' ').trim()

/* Veri değiştiren işlevler hangi tabloları etkiler (canlıda listeler yenilensin) */
const ISLEV_TABLO = {
  stok_isle: ['stok', 'stok_hareketleri'],
  transfer_iste: ['transferler'],
  transfer_ilerlet: ['transferler', 'stok', 'stok_hareketleri'],
  satis_kaydet: ['satislar', 'stok', 'stok_hareketleri'],
  satis_iptal: ['satislar', 'stok', 'stok_hareketleri'],
  is_emri_teslim: ['is_emirleri', 'satislar'],
  randevu_birak: ['randevular'],
}

/* ---------------------------------------------------------------- Supabase */
export function supabaseVeri(sb) {
  const sorgu = (tablo, { sec = '*', esit, icinde, ara, aralik, sirala = ['olusturma', false] } = {}) => {
    let s = sb.from(tablo).select(sec)
    for (const [k, v] of Object.entries(esit ?? {})) s = v === null ? s.is(k, null) : s.eq(k, v)
    for (const [k, v] of Object.entries(icinde ?? {})) s = s.in(k, v)
    if (aralik?.bas) s = s.gte(aralik.alan, aralik.bas)
    if (aralik?.bit) s = s.lte(aralik.alan, aralik.bit)
    const m = ara?.metin && aramaTemizle(ara.metin)
    if (m) s = s.or(ara.alanlar.map((a) => `${a}.ilike.%${m}%`).join(','))
    if (sirala) s = s.order(sirala[0], { ascending: !!sirala[1] })
    return s
  }
  const SAYFA = 1000 // sunucu tek istekte en çok bu kadar satır verir
  const sonuc = ({ data, error }) => {
    if (error) throw error
    return data
  }
  return {
    canli: true,
    listele: async (tablo, secenek = {}) => {
      const limit = secenek.limit ?? 500
      if (limit <= SAYFA) return sonuc(await sorgu(tablo, secenek).limit(limit))
      const hepsi = []
      for (let bas = 0; bas < limit; bas += SAYFA) {
        const parca = sonuc(await sorgu(tablo, secenek).order('id').range(bas, Math.min(bas + SAYFA, limit) - 1))
        hepsi.push(...parca)
        if (parca.length < SAYFA) break
      }
      return hepsi
    },
    getir: async (tablo, id, sec = '*') => sonuc(await sb.from(tablo).select(sec).eq('id', id).single()),
    ekle: async (tablo, kayit, sec = '*') => {
      const r = sonuc(await sb.from(tablo).insert(kayit).select(sec).single())
      haberVer(tablo)
      return r
    },
    guncelle: async (tablo, id, alanlar, sec = '*') => {
      const r = sonuc(await sb.from(tablo).update(alanlar).eq('id', id).select(sec).single())
      haberVer(tablo)
      return r
    },
    sil: async (tablo, id) => {
      const { error, count } = await sb.from(tablo).delete({ count: 'exact' }).eq('id', id)
      if (error) throw error
      if (!count) throw new Error('row-level security')
      haberVer(tablo)
    },
    say: async (tablo, { esit } = {}) => {
      let s = sb.from(tablo).select('id', { count: 'exact', head: true })
      for (const [k, v] of Object.entries(esit ?? {})) s = s.eq(k, v)
      const { count, error } = await s
      if (error) throw error
      return count
    },
    hepsi: async (tablo, { sec = '*', esit } = {}) => {
      const sonucu = []
      for (let bas = 0; ; bas += 1000) {
        let s = sb.from(tablo).select(sec).order('id').range(bas, bas + 999)
        for (const [k, v] of Object.entries(esit ?? {})) s = v === null ? s.is(k, null) : s.eq(k, v)
        const parca = sonuc(await s)
        sonucu.push(...parca)
        if (parca.length < 1000) return sonucu
      }
    },
    ekleCok: async (tablo, kayitlar, ilerleme) => {
      const eklenen = [], hatalar = []
      for (let i = 0; i < kayitlar.length; i += 200) {
        const parca = kayitlar.slice(i, i + 200)
        // Toplu eklemede eksik alan boş değil, veritabanındaki varsayılan olsun (kod, durum, tarih…)
        const { data, error } = await sb.from(tablo).insert(parca, { defaultToNull: false }).select('id')
        if (!error) eklenen.push(...data)
        else
          for (const k of parca) {
            const t = await sb.from(tablo).insert(k).select('id').single()
            if (t.error) hatalar.push({ kayit: k, hata: t.error })
            else eklenen.push(t.data)
          }
        ilerleme?.(Math.min(i + 200, kayitlar.length))
      }
      if (eklenen.length) haberVer(tablo)
      return { eklenen, hatalar }
    },
    cagir: async (islev, argumanlar = {}) => {
      const r = sonuc(await sb.rpc(islev, argumanlar))
      for (const t of ISLEV_TABLO[islev] ?? []) haberVer(t)
      return r
    },
    // Web sitesi görselleri: herkese açık kova (ör. "site"), yalnız yönetici yükler
    dosyaYukle: async (kova, ad, blob) => {
      const { error } = await sb.storage.from(kova).upload(ad, blob, { contentType: blob.type, upsert: false, cacheControl: '31536000' })
      if (error) throw error
      return sb.storage.from(kova).getPublicUrl(ad).data.publicUrl
    },
    dosyaSil: async (kova, adres) => {
      const yol = String(adres ?? '').split(`/object/public/${kova}/`)[1]
      if (yol) await sb.storage.from(kova).remove([decodeURIComponent(yol)])
    },
  }
}

/* -------------------------------------------------------------------- Demo */
// Veritabanındaki kısıtların aynısı: demo da gerçek sistem gibi hata versin.
const KISITLAR = {
  musteriler: (k) => {
    if (!k.ad || k.ad.trim().length < 2) throw new Error('musteriler_ad_check')
    if (k.telefon && !/^[1-9]\d{9}$/.test(k.telefon)) throw new Error('musteriler_telefon_check')
  },
  araclar: (k, db) => {
    if (!/^\d{2} [A-Z]{1,3} \d{2,5}$/.test(k.plaka ?? '')) throw new Error('araclar_plaka_check')
    if (db.araclar.some((a) => a.plaka === k.plaka && a.id !== k.id)) throw new Error('duplicate key value violates unique constraint "araclar_plaka_key"')
  },
  talepler: (k) => {
    if (!/^[1-9]\d{9}$/.test(k.telefon ?? '')) throw new Error('talepler_telefon_check')
  },
  aku_testleri: (k) => {
    if (k.garanti && (k.voltaj == null || k.olculen_cca == null || k.saglik == null)) throw new Error('garantide_olcum_zorunlu')
    if (k.garanti_karari === 'kabul_edilmedi' && (k.aciklama ?? '').trim().length < 10) throw new Error('red_gerekcesiz_olmaz')
  },
  lastik_oteli: (k) => {
    if (!/^\d{2} [A-Z]{1,3} \d{2,5}$/.test(k.plaka ?? '')) throw new Error('lastik_oteli_plaka_check')
    if (k.durum === 'teslim' && !k.teslim_tarihi) throw new Error('teslimde_tarih')
  },
  randevular: (k) => {
    if (!/^[1-9]\d{9}$/.test(k.telefon ?? '')) throw new Error('randevular_telefon_check')
    if (k.plaka && !/^\d{2} [A-Z]{1,3} \d{2,5}$/.test(k.plaka)) throw new Error('randevular_plaka_check')
    if (!k.islemler?.length) throw new Error('randevu_islem')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k.tarih ?? '') || !/^\d{2}:\d{2}$/.test(k.saat ?? '')) throw new Error('Tarih ve saat seçin.')
  },
  teklifler: (k) => {
    if (!k.ad || k.ad.trim().length < 2) throw new Error('teklifler_ad_check')
    if (k.telefon && !/^[1-9]\d{9}$/.test(k.telefon)) throw new Error('teklifler_telefon_check')
    if (!Array.isArray(k.kalemler) || !k.kalemler.length) throw new Error('teklif_kalem')
  },
  fiyat_listesi: (k) => {
    if (!k.ad || k.ad.trim().length < 2) throw new Error('fiyat_listesi_ad_check')
    if (k.fiyat == null || k.fiyat < 0) throw new Error('fiyat_listesi_fiyat')
  },
  kampanyalar: (k) => {
    if (!k.baslik || k.baslik.trim().length < 3) throw new Error('kampanyalar_baslik_check')
    if (k.baslangic && k.bitis && k.bitis < k.baslangic) throw new Error('kampanya_tarih')
  },
  siparisler: (k) => {
    if (!k.ad || k.ad.trim().length < 2) throw new Error('siparisler_ad_check')
    if (!/^[1-9]\d{9}$/.test(k.telefon ?? '')) throw new Error('siparisler_telefon_check')
    if (k.plaka && !/^\d{2} [A-Z]{1,3} \d{2,5}$/.test(k.plaka)) throw new Error('siparisler_plaka_check')
    if (!Array.isArray(k.kalemler) || !k.kalemler.length) throw new Error('siparis_kalem')
    if (k.beklenen_tarih && k.siparis_tarihi && k.beklenen_tarih < k.siparis_tarihi) throw new Error('siparis_tarih')
    if (['geldi', 'teslim'].includes(k.durum) && !k.gelis_tarihi) throw new Error('siparis_gelis')
    if (k.durum === 'teslim' && !k.teslim_tarihi) throw new Error('siparis_teslim')
  },
  subeler: (k) => {
    if (!k.ad || k.ad.trim().length < 2) throw new Error('subeler_ad_check')
  },
  urunler: (k) => {
    if (!['lastik', 'aku', 'jant'].includes(k.tur)) throw new Error('urunler_tur_check')
    if (!k.marka || k.marka.trim().length < 2) throw new Error('urunler_marka_check')
    if (k.tur === 'lastik' && !k.ebat) throw new Error('urun_lastik')
    if (k.tur === 'aku' && !(k.ah > 0)) throw new Error('urun_aku')
    if (k.tur === 'jant' && !(k.jant_inc > 0)) throw new Error('urun_jant')
    if (k.fiyat == null || k.fiyat < 0) throw new Error('urun_fiyat')
  },
  stok: (k, db) => {
    if (!Number.isInteger(k.adet) || k.adet < 0) throw new Error('stok_adet')
    if (db.stok?.some((x) => x.id !== k.id && x.urun_id === k.urun_id && x.sube_id === k.sube_id)) throw new Error('duplicate key value violates unique constraint "stok_urun_sube_key"')
  },
  gorusmeler: (k) => {
    if (!k.musteri_id) throw new Error('gorusme_musteri')
    if (!k.metin || k.metin.trim().length < 3) throw new Error('gorusme_metin')
  },
  is_emirleri: (k) => {
    if (!/^\d{2} [A-Z]{1,3} \d{2,5}$/.test(k.plaka ?? '')) throw new Error('is_emirleri_plaka_check')
    if (!k.ad || k.ad.trim().length < 2) throw new Error('is_emirleri_ad_check')
    if (!k.sikayet || k.sikayet.trim().length < 3) throw new Error('is_emri_sikayet')
  },
  firma: (k) => {
    if (!k.ad || k.ad.trim().length < 2 || k.ad.trim().length > 80) throw new Error('firma_ad_uzunluk')
    if (k.unvan && k.unvan.length > 160) throw new Error('firma_unvan_uzunluk')
    if (k.adres && k.adres.length > 250) throw new Error('firma_adres_uzunluk')
    if (k.telefon && !/^[0-9 +()-]{7,20}$/.test(k.telefon)) throw new Error('firma_telefon_bicim')
    if (k.eposta && !EPOSTA.test(k.eposta)) throw new Error('firma_eposta_bicim')
  },
}
const EPOSTA = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const ROLLER = ['yonetici', 'tezgah', 'atolye', 'muhasebe']

// RLS'teki gibi: bu tablolara yalnız yönetici yazar
const YONETICI_YAZAR = new Set(['profiller', 'firma', 'kampanyalar', 'fiyat_listesi', 'urunler', 'stok', 'subeler'])
// RLS'teki gibi: bu tablolara doğrudan yazılmaz, yalnız işlevle (stok_isle, satis_kaydet, transfer_*)
const ISLEVLE_YAZILIR = new Set(['satislar', 'satis_maliyetleri', 'stok_hareketleri', 'transferler'])
// RLS'teki gibi: bu tabloları yalnız yönetici ve muhasebe okur ve yazar (başkasına boş liste döner)
const MALI = new Set(['urun_maliyetleri', 'satis_maliyetleri'])
// RLS'teki gibi: bu tabloyu yalnız yönetici okur; ekleme yalnız calisan_ekle() ile
const YONETICI_OKUR = new Set(['davetler'])
const maliYetkili = (k) => ['yonetici', 'muhasebe'].includes(k?.rol)

const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 16).toString(16)).join('').toUpperCase()

// Türkçe alfabe sırası (Ç, Ğ, İ, Ö, Ş, Ü doğru yerde)
const harfSira = new Intl.Collator('tr')

export function demoVeri(firma, kullanici) {
  const anahtar = `managitor-demo-v1-${firma.kod}`
  let db
  try {
    db = JSON.parse(localStorage.getItem(anahtar))
  } catch {
    db = null
  }
  // Tarihler bugüne göre üretilir: ertesi gün açılınca demo verisi yenilenir
  if (db?.surum !== DEMO_SURUM || db.gun !== gunISO()) db = demoTohum(firma)
  const kaydet = () => {
    try {
      localStorage.setItem(anahtar, JSON.stringify(db))
    } catch {
      /* depolama doluysa demo yalnız bellekte sürer */
    }
  }
  kaydet()
  // Başka sekmede (ör. siteden randevu sayfası) yapılan kayıt bu sekmede de görünsün
  window.addEventListener('storage', (e) => {
    if (e.key !== anahtar || !e.newValue) return
    try {
      db = JSON.parse(e.newValue)
      haberVer('*')
    } catch {
      /* yarım yazılmış veri: yok sayılır */
    }
  })

  const no = (on, ad) => `${on}-${String((db.sayac[ad] = (db.sayac[ad] ?? 0) + 1)).padStart(5, '0')}`
  const VARSAYILAN = {
    musteriler: () => ({ tur: 'bireysel' }),
    talepler: () => ({ kod: `T-${hex(6)}`, kaynak: 'tezgah', durum: 'yeni', ayrinti: {} }),
    aku_testleri: () => ({ kod: `AT-${String(++db.sayac.aku).padStart(5, '0')}`, aku_marka: 'İnci Akü', garanti: false, test_tarihi: new Date().toISOString() }),
    lastik_oteli: () => ({ kod: `LO-${String(++db.sayac.otel).padStart(4, '0')}`, adet: 4, jantli: false, durum: 'depoda', giris_tarihi: new Date().toISOString().slice(0, 10) }),
    randevular: () => ({ kod: `R-${hex(6)}`, kaynak: 'tezgah', durum: 'onaylandi', islemler: [], ulasilamadi: 0, ilgili: null }),
    teklifler: () => ({ kod: `TK-${String((db.sayac.teklif = (db.sayac.teklif ?? 0) + 1)).padStart(5, '0')}`, durum: 'taslak', kdv_dahil: true, kalemler: [], hazirlayan: kullanici()?.id }),
    aramalar: () => ({ yapan: kullanici()?.id, sonuc: null, sonraki: null }),
    fiyat_listesi: () => ({ birim: 'adet', kdv: 20, sitede: false, aktif: true, sira: 0 }),
    kampanyalar: () => ({ yayinda: false, sira: 0, dugme: 'yok' }),
    siparisler: () => ({ kod: `SP-${String((db.sayac.siparis = (db.sayac.siparis ?? 0) + 1)).padStart(5, '0')}`, durum: 'bekliyor', kalemler: [], siparis_tarihi: new Date().toISOString().slice(0, 10), olusturan: kullanici()?.id }),
    satislar: () => ({ kod: no('ST', 'satis') }),
    transferler: () => ({ kod: no('TR', 'transfer') }),
    is_emirleri: () => ({ kod: no('IE', 'isEmri'), durum: 'kabul', kalemler: [], toplam: 0, kontrol: {}, acan: kullanici()?.id, satis_id: null, teslim_tarihi: null }),
    urunler: () => ({ kod: `U-${(db.sayac.urun = (db.sayac.urun ?? 1000) + 1)}`, kdv: 20, aktif: true }),
    stok: () => ({ adet: 0, raf: null, dot: null, min_adet: 0 }),
    gorusmeler: () => ({ tur: 'not', yapan: kullanici()?.id }),
  }

  // "*, musteri:musteriler(id,ad), personel:profiller!test_eden(ad)" → ilişki adı, tablo, bağlantı alanı
  const iliskiler = (sec = '*') => [...sec.matchAll(/(\w+):(\w+)(?:!(\w+))?\(/g)].map((m) => ({ ad: m[1], tablo: m[2], alan: m[3] ?? `${m[1]}_id` }))
  const bagla = (k, sec) => {
    const r = { ...k }
    for (const { ad, tablo, alan } of iliskiler(sec)) r[ad] = db[tablo]?.find((x) => x.id === k[alan]) ?? null
    return r
  }
  const bekle = () => new Promise((r) => setTimeout(r, 40))
  const yetki = (kosul) => {
    if (!kosul) throw new Error('row-level security')
  }

  /** Kayıt üretir ve tabloya koyar (denetim çağıranda) */
  const koy = (tablo, kayit) => {
    const simdi = new Date().toISOString()
    const k = { id: crypto.randomUUID(), olusturma: simdi, guncelleme: simdi, ...(VARSAYILAN[tablo]?.() ?? {}), ...kayit }
    ;(db[tablo] ??= []).push(k)
    return k
  }
  const haber = new Set()
  const islevler = demoIslevler({ db: () => db, kullanici, ekle: koy, haber, kisit: (t, k) => KISITLAR[t]?.(k, db) })
  /** Satışları yönetici ve muhasebe bütün şubelerde, diğerleri yalnız kendi şubesinde görür */
  const gorunur = (tablo, k) => {
    if (tablo === 'stok_hareketleri') return k.olusturma <= new Date().toISOString()
    if (tablo !== 'satislar') return true
    // Demo gününün saati gelmemiş satışları görünmez (demo-ticari.js)
    return k.olusturma <= new Date().toISOString() && (maliYetkili(kullanici()) || !kullanici()?.sube_id || k.sube_id === kullanici().sube_id)
  }

  return {
    canli: false,
    sifirla: () => {
      db = demoTohum(firma)
      kaydet()
      haberVer('*')
    },
    async listele(tablo, { sec, esit, icinde, ara, aralik, sirala = ['olusturma', false], limit = 500 } = {}) {
      await bekle()
      if (MALI.has(tablo) && !maliYetkili(kullanici())) return []
      if (YONETICI_OKUR.has(tablo) && kullanici()?.rol !== 'yonetici') return []
      let r = (db[tablo] ?? []).filter((k) => gorunur(tablo, k))
      for (const [k, v] of Object.entries(esit ?? {})) r = r.filter((x) => (v === null ? x[k] == null : x[k] === v))
      for (const [k, v] of Object.entries(icinde ?? {})) r = r.filter((x) => v.includes(x[k]))
      if (aralik?.bas) r = r.filter((x) => x[aralik.alan] >= aralik.bas)
      if (aralik?.bit) r = r.filter((x) => x[aralik.alan] <= aralik.bit)
      const m = ara?.metin && aramaTemizle(ara.metin).toLocaleLowerCase('tr')
      if (m) r = r.filter((x) => ara.alanlar.some((a) => String(x[a] ?? '').toLocaleLowerCase('tr').includes(m)))
      if (sirala) {
        const [a, artan] = sirala
        r.sort((x, y) => {
          const p = x[a] ?? '', q = y[a] ?? ''
          const f = typeof p === 'string' && typeof q === 'string' ? harfSira.compare(p, q) : p < q ? -1 : p > q ? 1 : 0
          return artan ? f : -f
        })
      }
      return r.slice(0, limit).map((k) => bagla(k, sec))
    },
    async getir(tablo, id, sec) {
      await bekle()
      const k = MALI.has(tablo) && !maliYetkili(kullanici()) ? null : db[tablo]?.find((x) => x.id === id && gorunur(tablo, x))
      if (!k) throw new Error('Kayıt bulunamadı.')
      return bagla(k, sec)
    },
    async ekle(tablo, kayit, sec) {
      await bekle()
      if (YONETICI_OKUR.has(tablo)) yetki(false)
      if (ISLEVLE_YAZILIR.has(tablo)) yetki(false)
      if (YONETICI_YAZAR.has(tablo)) yetki(kullanici()?.rol === 'yonetici')
      if (MALI.has(tablo)) yetki(maliYetkili(kullanici()))
      const simdi = new Date().toISOString()
      const k = { id: crypto.randomUUID(), olusturma: simdi, guncelleme: simdi, ...(VARSAYILAN[tablo]?.() ?? {}), ...kayit }
      KISITLAR[tablo]?.(k, db)
      ;(db[tablo] ??= []).push(k)
      kaydet()
      haberVer(tablo)
      return bagla(k, sec)
    },
    async guncelle(tablo, id, alanlar, sec) {
      await bekle()
      if (ISLEVLE_YAZILIR.has(tablo)) yetki(false)
      if (YONETICI_YAZAR.has(tablo)) yetki(kullanici()?.rol === 'yonetici')
      if (MALI.has(tablo)) yetki(maliYetkili(kullanici()))
      const i = db[tablo]?.findIndex((x) => x.id === id) ?? -1
      if (i < 0) throw new Error('Kayıt bulunamadı.')
      const k = { ...db[tablo][i], ...alanlar, guncelleme: new Date().toISOString(), guncelleyen: kullanici()?.id }
      KISITLAR[tablo]?.(k, db)
      db[tablo][i] = k
      kaydet()
      haberVer(tablo)
      return bagla(k, sec)
    },
    async sil(tablo, id) {
      await bekle()
      yetki(kullanici()?.rol === 'yonetici')
      db[tablo] = (db[tablo] ?? []).filter((x) => x.id !== id)
      kaydet()
      haberVer(tablo)
    },
    async say(tablo, { esit } = {}) {
      return (await this.listele(tablo, { esit, sirala: null, limit: 1e9 })).length
    },
    async hepsi(tablo, { sec, esit } = {}) {
      return this.listele(tablo, { sec, esit, sirala: null, limit: 1e9 })
    },
    async ekleCok(tablo, kayitlar, ilerleme) {
      await bekle()
      if (ISLEVLE_YAZILIR.has(tablo)) yetki(false)
      if (YONETICI_YAZAR.has(tablo)) yetki(kullanici()?.rol === 'yonetici')
      const eklenen = [], hatalar = []
      const simdi = new Date().toISOString()
      kayitlar.forEach((kayit, i) => {
        try {
          const k = { id: crypto.randomUUID(), olusturma: simdi, guncelleme: simdi, ...(VARSAYILAN[tablo]?.() ?? {}), ...kayit }
          KISITLAR[tablo]?.(k, db)
          ;(db[tablo] ??= []).push(k)
          eklenen.push({ id: k.id })
        } catch (hata) {
          hatalar.push({ kayit, hata })
        }
        if ((i + 1) % 200 === 0) ilerleme?.(i + 1)
      })
      ilerleme?.(kayitlar.length)
      kaydet()
      if (eklenen.length) haberVer(tablo)
      return { eklenen, hatalar }
    },
    // Veritabanı işlevlerinin demo karşılıkları (0006_yonetim.sql ile aynı kurallar)
    async cagir(islev, a = {}) {
      await bekle()
      if (islev === 'firma_kart') {
        const f = db.firma?.[0] ?? {}
        return { ad: f.ad ?? null, unvan: f.unvan ?? null, adres: f.adres ?? null, telefon: f.telefon ?? null, eposta: f.eposta ?? null }
      }
      if (islev === 'calisan_ekle') {
        if (kullanici()?.rol !== 'yonetici') throw new Error('yalniz_yonetici')
        const e = String(a.p_eposta ?? '').trim().toLowerCase()
        const ad = String(a.p_ad ?? '').trim()
        if (!EPOSTA.test(e)) throw new Error('gecersiz_eposta')
        if (ad.length < 2 || ad.length > 80) throw new Error('gecersiz_ad')
        if (!ROLLER.includes(a.p_rol)) throw new Error('gecersiz_rol')
        const p = db.profiller.find((x) => x.eposta === e)
        db.davetler ??= []
        if (p) {
          if (p.id === kullanici()?.id) throw new Error('kendi_hesabi')
          Object.assign(p, { ad, rol: a.p_rol, aktif: true })
          db.davetler = db.davetler.filter((d) => d.eposta !== e)
          kaydet()
          haberVer('profiller')
          return 'eklendi'
        }
        const d = db.davetler.find((x) => x.eposta === e)
        if (d) Object.assign(d, { ad, rol: a.p_rol, davet_eden: kullanici().id, olusturma: new Date().toISOString() })
        else db.davetler.push({ id: crypto.randomUUID(), eposta: e, ad, rol: a.p_rol, davet_eden: kullanici().id, olusturma: new Date().toISOString() })
        kaydet()
        haberVer('davetler')
        return 'davet'
      }
      if (Object.hasOwn(islevler, islev)) {
        haber.clear()
        // Yarıda kalan işlem hiçbir şey yazmasın (veritabanındaki gibi tek işlem)
        const onceki = /^(musteri_ozeti|satis_ozeti|site_icerik|randevu_doluluk)$/.test(islev) ? null : JSON.stringify(db)
        try {
          const sonuc = structuredClone(islevler[islev](a))
          if (onceki) kaydet()
          for (const t of haber) haberVer(t)
          return sonuc
        } catch (e) {
          if (onceki) db = JSON.parse(onceki)
          throw e
        }
      }
      throw new Error(`Bilinmeyen işlev: ${islev}`)
    },
    // Demo: görsel tarayıcıda veri adresi (data:) olarak saklanır
    async dosyaYukle(kova, ad, blob) {
      yetki(kullanici()?.rol === 'yonetici')
      return await new Promise((tamam, hata) => {
        const r = new FileReader()
        r.onload = () => tamam(r.result)
        r.onerror = () => hata(r.error)
        r.readAsDataURL(blob)
      })
    },
    async dosyaSil() {},
  }
}
