/* Randevu: işlemler, durumlar, WhatsApp metinleri */

import { denEki, gunUzun } from '../../lib/bicim'

export const ISLEMLER = {
  lastik: 'Lastik değişimi',
  mevsim: 'Mevsim değişimi',
  balans: 'Balans',
  rot: 'Ön düzen',
  aku: 'Akü',
  jant: 'Jant',
  bakim: 'Bakım',
  diger: 'Diğer',
}

export const DURUMLAR = {
  yeni: { ad: 'Onay bekliyor', ton: 'koyu' },
  onaylandi: { ad: 'Onaylandı', ton: 'cizgi' },
  geldi: { ad: 'Geldi', ton: 'iyi' },
  gelmedi: { ad: 'Gelmedi', ton: 'uyari' },
  iptal: { ad: 'İptal', ton: 'kotu' },
}

/** Kapasiteyi dolduranlar (gelmeyen ve iptal edilen yer tutmaz) */
export const YER_TUTAR = ['yeni', 'onaylandi', 'geldi']

export const KAYNAKLAR = { web: 'Web sitesi', whatsapp: 'WhatsApp', telefon: 'Telefon', tezgah: 'Tezgâh' }

/** Talep konusundan randevu işlemi */
export const KONUDAN_ISLEM = { lastik: 'lastik', aku: 'aku', servis: 'bakim', jant: 'jant', lastik_oteli: 'mevsim', diger: 'diger' }

export const islemMetni = (dizi = []) => dizi.map((i) => ISLEMLER[i] ?? i).join(', ')

/** sube: çok şubeli firmada randevunun şubesi; adres o şubenin adresi olur */
export function onayMesaji(r, firma, personel, sube) {
  const kim = personel ? `ben ${personel.split(' ')[0]}, ${denEki(firma.ad)}` : `${denEki(firma.ad)} yazıyoruz`
  const ne = islemMetni(r.islemler).toLocaleLowerCase('tr')
  if (r.durum === 'yeni') return `Merhaba ${r.ad}, ${kim}. ${gunUzun(r.tarih)} saat ${r.saat} için ${ne} randevu talebinizi aldık. Uygunluğu kontrol edip size dönüyoruz.`
  return `Merhaba ${r.ad}, ${kim}. ${gunUzun(r.tarih)} saat ${r.saat} için ${ne} randevunuz onaylandı.${r.plaka ? ` Plaka: ${r.plaka}.` : ''} ${sube ? `${sube.ad} şubemiz: ${sube.adres ?? firma.adres}` : `Adres: ${firma.adres}`}. Değişiklik için bu numaraya yazabilirsiniz.`
}

/** Başka sayfadan randevu formunu doldurarak açmak için adres */
export function randevuAdresi({ ad, telefon, plaka, islemler = [], ilgili, not } = {}) {
  const p = new URLSearchParams({ yeni: '1' })
  if (ad) p.set('ad', ad)
  if (telefon) p.set('tel', telefon)
  if (plaka) p.set('plaka', plaka)
  if (islemler.length) p.set('islem', islemler.join(','))
  if (ilgili) p.set('ilgili', `${ilgili.tablo}:${ilgili.id}:${ilgili.kod ?? ''}`)
  if (not) p.set('not', not)
  return `/randevular?${p}`
}
