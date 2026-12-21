/* ==========================================================================
   Firma ayarları (firma.ayarlar). Tek kaynak: çalışma saatleri hem web sitesinde
   görünür hem randevu saatlerini belirler. Veritabanındaki site_icerik() ve
   randevu_birak() fonksiyonları da aynı alanları okur.

   calisma_saatleri: { "1": ["08:30","18:30"], … "7": null }   1 = Pazartesi, null = kapalı
   ozel_gunler:      [{ tarih: "2027-01-01", ad: "Yılbaşı", kapali: true }]
                     ya da kısa gün: { tarih, ad, kapali: false, acilis: "08:30", kapanis: "13:00" }
   duyuru:           { aktif, metin, baslangic, bitis }   sitenin üstündeki tek satırlık bant
   randevu:          { sitede_acik, aralik_dk, kapasite, ileri_gun, en_erken_saat }
                     sitede_acik yoksa kapalı sayılır (veritabanı da öyle); yönetici açar
   sadakat:          { altin|gumus|bronz: { min, indirim, avantaj } }   min: son 24 ayda geliş sayısı
   ========================================================================== */

import { useCallback } from 'react'
import { useKayit, useOturum } from './oturum'
import { gunISO, isoGun } from './bicim'

export const VARSAYILAN_AYAR = {
  calisma_saatleri: { 1: ['08:30', '18:30'], 2: ['08:30', '18:30'], 3: ['08:30', '18:30'], 4: ['08:30', '18:30'], 5: ['08:30', '18:30'], 6: ['08:30', '14:00'], 7: null },
  ozel_gunler: [],
  duyuru: { aktif: false, metin: '', baslangic: '', bitis: '' },
  randevu: { sitede_acik: false, aralik_dk: 30, kapasite: 2, ileri_gun: 30, en_erken_saat: 2 },
  sadakat: { altin: { min: 9, indirim: 0, avantaj: '' }, gumus: { min: 5, indirim: 0, avantaj: '' }, bronz: { min: 2, indirim: 0, avantaj: '' } },
}

export function ayarBirlestir(a = {}) {
  const v = VARSAYILAN_AYAR
  return {
    calisma_saatleri: { ...v.calisma_saatleri, ...(a.calisma_saatleri ?? {}) },
    ozel_gunler: Array.isArray(a.ozel_gunler) ? a.ozel_gunler : [],
    duyuru: { ...v.duyuru, ...(a.duyuru ?? {}) },
    randevu: { ...v.randevu, ...(a.randevu ?? {}) },
    sadakat: Object.fromEntries(Object.entries(v.sadakat).map(([k, x]) => [k, { ...x, ...(a.sadakat?.[k] ?? {}) }])),
  }
}

export function useFirmaAyar() {
  const { veri } = useOturum()
  const k = useKayit('firma', 1)
  const kaydet = useCallback((ayar) => veri.guncelle('firma', 1, { ayarlar: { ...(k.veri?.ayarlar ?? {}), ...ayar } }), [veri, k.veri])
  return { ayar: ayarBirlestir(k.veri?.ayarlar), yukleniyor: k.yukleniyor, hata: k.hata, kaydet }
}

const dk = (s) => {
  const [h, m] = String(s).split(':').map(Number)
  return h * 60 + m
}
const hhmm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`

/** O günün açılış/kapanışı; özel gün varsa o geçerli → { acik, acilis, kapanis, ozel } */
export function gunSaatleri(ayar, iso) {
  const ozel = ayar.ozel_gunler.find((o) => o.tarih === iso) ?? null
  if (ozel?.kapali) return { acik: false, ozel }
  if (ozel?.acilis && ozel?.kapanis) return { acik: true, acilis: ozel.acilis, kapanis: ozel.kapanis, ozel }
  const s = ayar.calisma_saatleri[isoGun(iso)]
  return s ? { acik: true, acilis: s[0], kapanis: s[1], ozel } : { acik: false, ozel }
}

/** Randevu saatleri: açılıştan kapanıştan bir aralık öncesine kadar */
export function dilimler(ayar, iso) {
  const g = gunSaatleri(ayar, iso)
  if (!g.acik) return []
  const a = ayar.randevu.aralik_dk || 30
  const r = []
  for (let t = dk(g.acilis); t + a <= dk(g.kapanis); t += a) r.push(hhmm(t))
  return r
}

/** Saati bulunduğu dilime indirir: "09:40" → "09:30" (aralık 30 ise) */
export function dilimeIndir(ayar, iso, saat) {
  const d = dilimler(ayar, iso)
  const s = dk(saat)
  let son = null
  for (const x of d) if (dk(x) <= s) son = x
  return son ?? d[0] ?? saat.slice(0, 5)
}

/** Bugün için geçmiş saatler seçilemesin */
export const gecmisMi = (iso, saat) => iso < gunISO() || (iso === gunISO() && saat <= new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(new Date()))
