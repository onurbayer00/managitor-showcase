/* Ürünler: lastik, akü ve jantın kendine özgü bilgileri, süzgeçleri ve adlandırması. */

import { sayi } from '../../lib/bicim'

export const TURLER = {
  lastik: { ad: 'Lastik', ikon: 'lastik' },
  aku: { ad: 'Akü', ikon: 'aku' },
  jant: { ad: 'Jant', ikon: 'jant' },
}
export const MEVSIMLER = { kis: 'Kış', yaz: 'Yaz', dort_mevsim: 'Dört mevsim' }
export const SINIFLAR = { binek: 'Binek', ticari: 'Hafif ticari', agir: 'Kamyon ve otobüs', forklift: 'Forklift' }
export const AKU_TIPLERI = { standart: 'Standart', efb: 'EFB (start-stop)', agm: 'AGM (start-stop)', agir: 'Ağır vasıta' }
export const MALZEMELER = { celik: 'Çelik', aluminyum: 'Alüminyum' }

/** Jant inçi: "205/55 R16" → 16, "315/80 R22.5" → 22.5, "7.00-12" → 12 */
export const ebatInc = (ebat) => {
  const m = String(ebat ?? '').match(/(?:R|-)\s?(\d+(?:[.,]\d)?)C?$/i)
  return m ? Number(m[1].replace(',', '.')) : null
}

/** "2055516", "205 55 16", "205/55R16" aynı ebadı bulsun diye yalnız rakamlar */
const rakam = (s) => String(s ?? '').replace(/\D/g, '')

/** Ürünün tam adı: teklifte, satışta ve listede aynı yazılır */
export function urunAdi(u) {
  if (!u) return ''
  if (u.tur === 'lastik') return [u.marka, u.model, u.ebat, u.yuk_hiz].filter(Boolean).join(' ')
  if (u.tur === 'aku') return [u.marka, u.model, u.ah && `${u.ah} Ah`, u.cca && `${u.cca} A`, { efb: 'EFB', agm: 'AGM' }[u.aku_tipi]].filter(Boolean).join(' ')
  return [u.marka, u.model, u.jant_inc && `${sayi(u.jant_inc)} inç`, u.bijon].filter(Boolean).join(' ')
}

/** Ürün satırının altındaki kısa bilgi */
export function urunAlt(u) {
  if (u.tur === 'lastik') return [MEVSIMLER[u.mevsim], SINIFLAR[u.sinif]].filter(Boolean).join(' · ')
  if (u.tur === 'aku') return AKU_TIPLERI[u.aku_tipi] ?? ''
  return MALZEMELER[u.malzeme] ?? ''
}

/** Türe göre ayrıntılı süzgeçler: seçenekler eldeki ürünlerden çıkar */
export const SUZGECLER = {
  lastik: [
    { id: 'ebat', ad: 'Ebat', yaz: 'Ör. 205/55 R16', uy: (u, v) => rakam(u.ebat).includes(rakam(v)) },
    { id: 'inc', ad: 'Jant', deger: (u) => ebatInc(u.ebat), yazi: (v) => `${sayi(v)} inç` },
    { id: 'mevsim', ad: 'Mevsim', deger: (u) => u.mevsim, yazi: (v) => MEVSIMLER[v] },
    { id: 'sinif', ad: 'Araç', deger: (u) => u.sinif, yazi: (v) => SINIFLAR[v] },
    { id: 'marka', ad: 'Marka', deger: (u) => u.marka },
  ],
  aku: [
    { id: 'ah', ad: 'Kapasite', deger: (u) => u.ah, yazi: (v) => `${v} Ah` },
    { id: 'cca', ad: 'En az marş gücü', yaz: 'Ör. 540', uy: (u, v) => !rakam(v) || u.cca >= Number(rakam(v)) },
    { id: 'aku_tipi', ad: 'Tip', deger: (u) => u.aku_tipi, yazi: (v) => AKU_TIPLERI[v] },
    { id: 'marka', ad: 'Marka', deger: (u) => u.marka },
  ],
  jant: [
    { id: 'jant_inc', ad: 'Çap', deger: (u) => Number(u.jant_inc), yazi: (v) => `${sayi(v)} inç` },
    { id: 'bijon', ad: 'Bijon', deger: (u) => u.bijon },
    { id: 'malzeme', ad: 'Malzeme', deger: (u) => u.malzeme, yazi: (v) => MALZEMELER[v] },
    { id: 'marka', ad: 'Marka', deger: (u) => u.marka },
  ],
}

export function suzgecSecenekleri(sz, urunler) {
  const say = new Map()
  for (const u of urunler) {
    const v = sz.deger(u)
    if (v != null && v !== '') say.set(v, (say.get(v) ?? 0) + 1)
  }
  return [...say].map(([deger, n]) => ({ deger: String(deger), ad: sz.yazi?.(deger) ?? String(deger), n, sira: deger })).sort((a, b) => (typeof a.sira === 'number' ? a.sira - b.sira : a.ad.localeCompare(b.ad, 'tr')))
}

// "SOLIDEAL" ile "solideal" aynı bulunsun: büyük I'nın ı'ya dönmesi giderilir
const duz = (s) => String(s).toLocaleLowerCase('tr').replace(/ı/g, 'i')

export function suz(urunler, tur, f, ara = '') {
  const kelimeler = duz(ara).split(/\s+/).filter(Boolean)
  return urunler.filter(
    (u) =>
      u.tur === tur &&
      SUZGECLER[tur].every((sz) => {
        const v = f[sz.id]
        if (v == null || v === '') return true
        return sz.uy ? sz.uy(u, v) : String(sz.deger(u)) === String(v)
      }) &&
      (!kelimeler.length || kelimeler.every((k) => duz(`${urunAdi(u)} ${urunAlt(u)} ${u.kod}`).includes(k) || (/\d{3}/.test(k) && rakam(u.ebat).includes(rakam(k)) && rakam(k).length >= 3))),
  )
}

/** Lastik ve jantta takım dört adettir */
export const varsayilanAdet = (u) => (u.tur === 'aku' ? 1 : ['agir', 'forklift'].includes(u.sinif) ? 2 : 4)

/** Kayıtlı aracın bilgisinden hazır süzgeç: "205/55 R16" → lastik ebadı, "60 Ah 540 A" → akü */
export function aractanSuzgec(arac) {
  const ah = arac?.aku_tipi?.match(/(\d+)\s*Ah/i)?.[1]
  const inc = ebatInc(arac?.lastik_ebadi)
  return { ...(arac?.lastik_ebadi ? { lastik: { ebat: arac.lastik_ebadi } } : {}), ...(ah ? { aku: { ah } } : {}), ...(inc ? { jant: { jant_inc: String(inc) } } : {}) }
}
