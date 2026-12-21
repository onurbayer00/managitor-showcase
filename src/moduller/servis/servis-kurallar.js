/* Servis iş emirleri: durumlar, kontrol listesi, müşteri mesajı. */

import { denEki, para } from '../../lib/bicim'

export const SERVIS_DURUM = {
  kabul: { ad: 'Araç kabul', ton: 'koyu' },
  islemde: { ad: 'İşlemde', ton: 'uyari' },
  parca: { ad: 'Parça bekliyor', ton: 'kotu' },
  hazir: { ad: 'Hazır', ton: 'iyi' },
  teslim: { ad: 'Teslim edildi', ton: 'cizgi' },
  iptal: { ad: 'İptal', ton: 'cizgi' },
}
export const ACIK_DURUM = ['kabul', 'islemde', 'parca', 'hazir']

export const KONTROL = { yag: 'Motor yağı', antifriz: 'Antifriz', fren: 'Frenler', lastik: 'Lastikler', aku: 'Akü', far: 'Farlar', silecek: 'Silecekler', alttakim: 'Alt takım' }
export const KONTROL_SONUC = { iyi: { ad: 'İyi', ton: 'iyi' }, dikkat: { ad: 'Takip', ton: 'uyari' }, degismeli: { ad: 'Değişmeli', ton: 'kotu' } }

/** Servise giden randevu işlemleri; lastik, akü ve jant randevuları kendi ekranında kalır */
export const SERVIS_ISLEM = ['bakim', 'rot', 'diger']
export const servisRandevusu = (r) => r.islemler.some((i) => SERVIS_ISLEM.includes(i))

export function hazirMesaji(e, firma, personel) {
  const kim = personel ? `ben ${personel.split(' ')[0]}, ${denEki(firma.ad)}` : `${denEki(firma.ad)} yazıyoruz`
  return `Merhaba ${e.ad}, ${kim}. ${e.plaka} plakalı aracınızın işlemleri bitti, teslim alabilirsiniz.${e.toplam > 0 ? ` Toplam: ${para(e.toplam)} (KDV dahil).` : ''}`
}
