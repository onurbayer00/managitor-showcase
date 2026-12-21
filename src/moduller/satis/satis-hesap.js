/* Satış toplamları: gün × şube özetlerinden dönem, ödeme, ürün grubu ve şube kırılımı. */

import { gunEkle, gunFarki, gunISO, gunUzun, isoGun } from '../../lib/bicim'

export const ODEMELER = { kart: 'Kredi kartı', nakit: 'Nakit', havale: 'Havale / EFT', cari: 'Açık hesap' }
export const GRUPLAR = { lastik: 'Lastik', aku: 'Akü', jant: 'Jant', hizmet: 'Montaj, balans, rot', servis: 'Servis', diger: 'Diğer' }

const sayi = (x) => Number(x ?? 0)

/** Özet satırlarını toplar; maliyet görme yetkisi yoksa kar null */
export function topla(satirlar) {
  const t = { adet: 0, toplam: 0, net: 0, maliyet: 0, odemeler: {}, gruplar: {}, subeler: {}, maliyetVar: satirlar.length > 0 }
  for (const x of satirlar) {
    t.adet += sayi(x.adet)
    t.toplam += sayi(x.toplam)
    t.net += sayi(x.net)
    if (x.maliyet == null) t.maliyetVar = false
    else t.maliyet += sayi(x.maliyet)
    for (const [k, v] of Object.entries(x.odemeler ?? {})) t.odemeler[k] = (t.odemeler[k] ?? 0) + sayi(v)
    for (const [k, v] of Object.entries(x.gruplar ?? {})) t.gruplar[k] = (t.gruplar[k] ?? 0) + sayi(v)
    t.subeler[x.sube_id] = (t.subeler[x.sube_id] ?? 0) + sayi(x.toplam)
  }
  return { ...t, kar: t.maliyetVar ? t.net - t.maliyet : null }
}

const ayBasi = (g) => g.slice(0, 8) + '01'
const oncekiAy = (g) => ayBasi(gunEkle(ayBasi(g), -1))
const AYLAR = new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', month: 'long', year: 'numeric' })

/** Dönem sınırları ve karşılaştırılacak dönem. kip: gun | hafta | ay ; g: dönemin içindeki bir gün */
export function donem(kip, g) {
  const bugun = gunISO()
  if (kip === 'hafta') {
    const bas = gunEkle(g, 1 - isoGun(g))
    const bit = gunEkle(bas, 6)
    const son = bit > bugun ? bugun : bit
    return { bas, bit: son, ad: `${+bas.slice(8)} – ${gunUzun(bit).replace(/ \S+$/, '')}`, onceBas: gunEkle(bas, -7), onceBit: gunEkle(son, -7), onceAd: bit > bugun ? 'geçen hafta aynı günler' : 'önceki hafta', geri: gunEkle(bas, -7), ileri: gunEkle(bas, 7) }
  }
  if (kip === 'ay') {
    const bas = ayBasi(g)
    const sonraki = ayBasi(gunEkle(bas, 32))
    const bit = gunEkle(sonraki, -1)
    const son = bit > bugun ? bugun : bit
    const once = oncekiAy(g)
    const adet = gunFarki(bas, son)
    const onceBit = bit > bugun ? gunEkle(once, adet) : gunEkle(bas, -1)
    return { bas, bit: son, ad: AYLAR.format(new Date(bas + 'T12:00:00Z')), onceBas: once, onceBit: onceBit < bas ? onceBit : gunEkle(bas, -1), onceAd: bit > bugun ? `geçen ayın ilk ${adet + 1} günü` : 'önceki ay', geri: once, ileri: sonraki }
  }
  return { bas: g, bit: g, ad: gunUzun(g), onceBas: gunEkle(g, -7), onceBit: gunEkle(g, -7), onceAd: `geçen ${gunUzun(g).split(' ').at(-1).toLocaleLowerCase('tr')}`, geri: gunEkle(g, -1), ileri: gunEkle(g, 1) }
}

export const kalemOzeti = (kalemler) => kalemler.map((k) => `${k.adet} × ${k.ad}`).join(', ')
