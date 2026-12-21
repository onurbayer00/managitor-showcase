/* Teklif tutarları. Fiyatlar KDV dahil ya da hariç girilebilir; toplam kuruşa yuvarlanır. */

import { denEki, para, tarih, yuvarla } from '../../lib/bicim'

export const DURUMLAR = {
  taslak: { ad: 'Taslak', ton: 'cizgi' },
  gonderildi: { ad: 'Gönderildi', ton: 'uyari' },
  kabul: { ad: 'Kabul edildi', ton: 'iyi' },
  red: { ad: 'Reddedildi', ton: 'kotu' },
}

export const KDV_ORANLARI = [20, 10, 1, 0]

/**
 * kalem: { ad, adet, birim, fiyat, iskonto (%), kdv (%) }
 * kdvDahil: fiyat KDV dahil mi
 * → { satirlar[{…, tutar}], net, kdvler[{oran, tutar}], kdv, iskonto, toplam }
 */
export function hesapla(kalemler = [], kdvDahil = true) {
  const kdvler = new Map()
  let netT = 0, tutarT = 0, iskT = 0
  const satirlar = kalemler.map((k) => {
    const adet = Number(k.adet) || 0
    const fiyat = Number(k.fiyat) || 0
    const isk = Math.min(100, Math.max(0, Number(k.iskonto) || 0))
    const oran = Number(k.kdv ?? 20)
    const liste = adet * fiyat
    const tutar = liste * (1 - isk / 100)
    const net = kdvDahil ? tutar / (1 + oran / 100) : tutar
    kdvler.set(oran, (kdvler.get(oran) ?? 0) + net * (oran / 100))
    netT += net
    tutarT += tutar
    iskT += liste - tutar
    return { ...k, tutar: yuvarla(tutar) }
  })
  const kdvListe = [...kdvler].filter(([o]) => o > 0).sort((a, b) => b[0] - a[0]).map(([oran, t]) => ({ oran, tutar: yuvarla(t) }))
  // KDV dahil fiyatta müşterinin gördüğü toplam satır toplamlarıdır; KDV aradaki farktır
  const toplam = kdvDahil ? yuvarla(tutarT) : yuvarla(yuvarla(netT) + kdvListe.reduce((t, x) => t + x.tutar, 0))
  const net = kdvDahil ? yuvarla(toplam - kdvListe.reduce((t, x) => t + x.tutar, 0)) : yuvarla(netT)
  return { satirlar, net, kdvler: kdvListe, kdv: yuvarla(toplam - net), iskonto: yuvarla(iskT), toplam }
}

export const ozet = (kalemler = []) => (kalemler.length ? `${kalemler[0].ad}${kalemler.length > 1 ? ` +${kalemler.length - 1} kalem` : ''}` : '')

export function teklifMesaji(t, firma, personel) {
  const h = hesapla(t.kalemler, t.kdv_dahil)
  const kim = personel ? `ben ${personel.split(' ')[0]}, ${denEki(firma.ad)}` : `${denEki(firma.ad)} yazıyoruz`
  const satirlar = h.satirlar.map((k) => `• ${k.adet} ${k.birim || 'adet'} ${k.ad}: ${para(k.tutar)}`).join('\n')
  return `Merhaba ${t.ad}, ${kim}. ${t.kod} numaralı teklifimiz:\n${satirlar}\nToplam (KDV dahil): ${para(h.toplam)}${t.gecerlilik ? `\nGeçerlilik: ${tarih(t.gecerlilik)}` : ''}${t.notlar ? `\n${t.notlar}` : ''}`
}

/** Başka sayfadan teklif formunu doldurarak açmak için adres */
export function teklifAdresi({ ad, telefon, plaka, kalemler = [], talep } = {}) {
  const p = new URLSearchParams({ yeni: '1' })
  if (ad) p.set('ad', ad)
  if (telefon) p.set('tel', telefon)
  if (plaka) p.set('plaka', plaka)
  for (const k of kalemler) p.append('kalem', `${k.adet ?? 1}|${k.ad}`)
  if (talep) p.set('talep', talep)
  return `/teklifler?${p}`
}
