/* Müşteri siparişleri: stokta olmayan lastik, akü, jant için tedarikçiden istenen ürünler. */

import { denEki, gunEkle, isoGun, sayi } from '../../lib/bicim'

export const DURUMLAR = {
  bekliyor: { ad: 'Bekleniyor', ton: 'uyari' },
  geldi: { ad: 'Geldi', ton: 'iyi' },
  teslim: { ad: 'Teslim edildi', ton: 'cizgi' },
  iptal: { ad: 'İptal', ton: 'kotu' },
}

/** Beklenen tarih yoksa, siparişten bu kadar iş günü sonra gecikmiş sayılır (Pazar hariç) */
export const GECIKME_IS_GUNU = 10

/** bas'tan sonraki günden son'a kadar Pazar hariç gün sayısı */
export function isGunu(bas, son) {
  let n = 0
  for (let d = gunEkle(bas, 1); d <= son; d = gunEkle(d, 1)) if (isoGun(d) !== 7) n++
  return n
}
/** bas'a n iş günü ekler (Pazar atlanır) */
export function isGunuEkle(bas, n) {
  let d = bas
  while (n > 0) {
    d = gunEkle(d, 1)
    if (isoGun(d) !== 7) n--
  }
  return d
}

export function gecikti(s, bugun) {
  if (s.durum !== 'bekliyor') return false
  if (s.beklenen_tarih) return s.beklenen_tarih < bugun
  return isGunu(s.siparis_tarihi, bugun) > GECIKME_IS_GUNU
}

export const kalemOzet = (kalemler = []) => kalemler.map((k) => `${sayi(k.adet)} × ${k.ad}`).join(', ')

/** Kalemlerden randevu işlemi tahmini */
export function siparisIslem(kalemler = []) {
  const m = kalemler.map((k) => k.ad.toLocaleLowerCase('tr')).join(' ')
  const r = []
  if (/lastik|r1\d|\/\d{2}/.test(m)) r.push('lastik', 'balans')
  if (/akü|aku/.test(m)) r.push('aku')
  if (/jant/.test(m)) r.push('jant')
  return r.length ? [...new Set(r)] : ['diger']
}

export function geldiMesaji(s, firma, personel) {
  const kim = personel ? `ben ${personel.split(' ')[0]}, ${denEki(firma.ad)}` : `${denEki(firma.ad)} yazıyoruz`
  return `Merhaba ${s.ad}, ${kim}. Siparişini verdiğiniz ${kalemOzet(s.kalemler)} geldi.${s.plaka ? ` ${s.plaka} plakalı aracınız için` : ''} Montaj için size uygun bir gün ayarlayalım mı?`
}
