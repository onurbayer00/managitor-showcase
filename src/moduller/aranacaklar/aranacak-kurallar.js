/* ==========================================================================
   Aranacaklar: kayıtlardan otomatik çıkan arama listesi + elle eklenen hatırlatmalar.
   Her arama "aramalar" tablosuna yazılır. Bir kayıt, sonucu kesinleşince
   (ulaşıldı, randevu verildi, ilgilenmiyor) listeden düşer; "ulaşılamadı" ya da
   "sonra ara" denirse verilen tarihe kadar gizlenir.

   anahtar: kuralın hangi kayıt için çalıştığı
     lastik_oteli:<id>:<hatırlatma tarihi>  · aku_testleri:<id> · teklifler:<id>
     siparisler:<id>:<ilk|tekrar> · musteriler:<id> (uzun süredir gelmeyen) · elle:<rastgele>
   ========================================================================== */

import { useOturum, useListe } from '../../lib/oturum'
import { denEki, gunEkle, gunFarki, gunISO, tarih } from '../../lib/bicim'
import { MEVSIM } from '../lastik-oteli/LastikOteli'
import { geldiMesaji, kalemOzet, siparisIslem } from '../siparisler/siparis-kurallar'

export const KONULAR = {
  hatirlatma: 'Hatırlatma',
  siparis: 'Sipariş geldi',
  teklif: 'Teklif cevabı',
  aku: 'Akü takibi',
  mevsim: 'Mevsim değişimi',
  gelmeyen: 'Uzun süredir gelmeyen',
}

export const SONUCLAR = {
  ulasildi: { ad: 'Ulaşıldı', son: true },
  randevu: { ad: 'Randevu verildi', son: true },
  ilgilenmiyor: { ad: 'İlgilenmiyor', son: true },
  ulasilamadi: { ad: 'Ulaşılamadı', son: false, gun: 2 },
  sonra: { ad: 'Sonra aranacak', son: false, gun: 7 },
}

const SIRA = Object.keys(KONULAR)
const GELMEYEN_GUN = [330, 730] // son işlemden bu kadar gün geçmişse
const SESSIZ_GUN = 180 // "gelmeyen" için kesin sonuçtan sonra bu kadar gün yeniden önerilmez
const SIPARIS_TEKRAR_GUN = 5 // haber verilen müşteri bu kadar günde gelmezse yeniden aranır

export function useAranacaklar(etkin = true) {
  const { firma, kullanici } = useOturum()
  const bugun = gunISO()
  const otelVar = etkin && firma.paketler.includes('otel')
  const akuVar = etkin && firma.paketler.includes('aku')
  const cek = etkin && firma.paketler.includes('cekirdek')
  const s = { sirala: null, limit: 10000 }
  const aramalar = useListe(cek ? 'aramalar' : null, { ...s, aralik: { alan: 'olusturma', bas: gunEkle(bugun, -400) + 'T00:00:00' } })
  const musteriler = useListe(cek ? 'musteriler' : null, s)
  const otel = useListe(otelVar ? 'lastik_oteli' : null, s)
  const testler = useListe(akuVar ? 'aku_testleri' : null, s)
  const teklifler = useListe(cek ? 'teklifler' : null, s)
  const randevular = useListe(cek ? 'randevular' : null, s)
  const talepler = useListe(cek ? 'talepler' : null, s)
  const siparisler = useListe(cek ? 'siparisler' : null, { ...s, esit: { durum: 'geldi' } })
  const hepsi = [aramalar, musteriler, otel, testler, teklifler, randevular, talepler, siparisler]
  const yukleniyor = hepsi.some((x) => x.yukleniyor)
  const hata = hepsi.find((x) => x.hata)?.hata ?? null
  if (yukleniyor || hata) return { liste: [], planli: [], yukleniyor, hata }

  const M = new Map(musteriler.veri.map((m) => [m.id, m]))
  const kayitlar = new Map()
  for (const a of aramalar.veri) (kayitlar.get(a.anahtar) ?? kayitlar.set(a.anahtar, []).get(a.anahtar)).push(a)
  for (const d of kayitlar.values()) d.sort((x, y) => (x.olusturma < y.olusturma ? 1 : -1))

  /** Kural kaydı listede mi? → { goster, deneme, son } */
  const durum = (anahtar, sessiz) => {
    const d = kayitlar.get(anahtar) ?? []
    const son = d[0]
    const deneme = d.filter((x) => x.sonuc === 'ulasilamadi').length
    if (!son) return { goster: true, deneme, son }
    if (SONUCLAR[son.sonuc]?.son) return { goster: !!sessiz && gunFarki(gunISO(son.olusturma), bugun) > sessiz, deneme, son }
    if (son.sonraki && son.sonraki > bugun) return { goster: false, deneme, son }
    return { goster: true, deneme, son }
  }
  const liste = []
  const ekle = (k, sessiz) => {
    const d = durum(k.anahtar, sessiz)
    if (d.goster && k.telefon) liste.push({ ...k, deneme: d.deneme, sonDeneme: d.son ?? null })
  }

  // Lastik oteli: hatırlatma tarihi geçmiş ya da 7 gün içinde
  for (const x of otel.veri) {
    if (x.durum !== 'depoda' || !x.hatirlatma_tarihi || x.hatirlatma_tarihi > gunEkle(bugun, 7)) continue
    const m = M.get(x.musteri_id)
    ekle({
      anahtar: `lastik_oteli:${x.id}:${x.hatirlatma_tarihi}`, konu: 'mevsim', musteri_id: m?.id, ad: m?.ad, telefon: m?.telefon, plaka: x.plaka,
      neden: `${MEVSIM[x.mevsim]} lastikleri depoda (${x.adet} adet ${x.ebat}, raf ${x.raf ?? '—'})`, mevsim: x.mevsim,
      tarih: x.hatirlatma_tarihi, ilgili: { tablo: 'lastik_oteli', id: x.id, kod: x.kod }, yol: `/lastik-oteli?ac=${x.id}`, islemler: ['mevsim', 'balans'],
    })
  }

  // Akü: değişim önerildi ama garanti dışı (2–30 gün önce) ya da şarj edildi (7–21 gün önce); aynı plakaya sonra test yapılmadıysa
  const sonTest = new Map()
  for (const t of testler.veri) if (!sonTest.has(t.plaka) || sonTest.get(t.plaka) < t.test_tarihi) sonTest.set(t.plaka, t.test_tarihi)
  for (const t of testler.veri) {
    const g = gunFarki(gunISO(t.test_tarihi), bugun)
    const degis = ['degistir', 'arizali'].includes(t.sonuc) && !t.garanti && g >= 2 && g <= 30
    const sarj = t.sonuc === 'sarj' && g >= 7 && g <= 21
    if (!(degis || sarj) || sonTest.get(t.plaka) > t.test_tarihi) continue
    const m = M.get(t.musteri_id)
    ekle({
      anahtar: `aku_testleri:${t.id}`, konu: 'aku', musteri_id: m?.id, ad: m?.ad, telefon: m?.telefon, plaka: t.plaka,
      neden: degis ? `${tarih(t.test_tarihi)} testinde değişim önerildi, garanti dışı` : `${tarih(t.test_tarihi)} testinde şarj edildi, kontrol`,
      alt: degis ? 'satis' : 'kontrol', testTarihi: t.test_tarihi,
      tarih: gunEkle(gunISO(t.test_tarihi), degis ? 2 : 7), ilgili: { tablo: 'aku_testleri', id: t.id, kod: t.kod }, yol: `/aku?ac=${t.id}`, islemler: ['aku'],
    })
  }

  // Teklif: gönderileli 2 gün olmuş, cevap yok, geçerliliği 3 günden fazla geçmemiş
  for (const t of teklifler.veri) {
    if (t.durum !== 'gonderildi' || !t.gonderim_tarihi) continue
    const g = gunFarki(gunISO(t.gonderim_tarihi), bugun)
    if (g < 2 || (t.gecerlilik && gunFarki(t.gecerlilik, bugun) > 3)) continue
    ekle({
      anahtar: `teklifler:${t.id}`, konu: 'teklif', musteri_id: t.musteri_id, ad: t.ad, telefon: t.telefon, plaka: t.plaka,
      neden: `${t.kod} ${g} gün önce gönderildi, cevap yok`, tarih: gunEkle(gunISO(t.gonderim_tarihi), 2), teklifKod: t.kod, gonderim: t.gonderim_tarihi,
      ilgili: { tablo: 'teklifler', id: t.id, kod: t.kod }, yol: `/teklifler?ac=${t.id}`,
    })
  }

  // Sipariş: ürün geldi ama müşteriye haber verilmedi ya da haber verileli 5 gün oldu, teslim alınmadı
  for (const x of siparisler.veri) {
    const g = x.bildirim_tarihi ? gunFarki(gunISO(x.bildirim_tarihi), bugun) : null
    if (g != null && g < SIPARIS_TEKRAR_GUN) continue
    ekle({
      anahtar: `siparisler:${x.id}:${x.bildirim_tarihi ? 'tekrar' : 'ilk'}`, konu: 'siparis', musteri_id: x.musteri_id, ad: x.ad, telefon: x.telefon, plaka: x.plaka,
      neden: x.bildirim_tarihi ? `${x.kod}: ürün ${tarih(x.gelis_tarihi)} geldi, haber verileli ${g} gün oldu, teslim alınmadı` : `${x.kod}: ${kalemOzet(x.kalemler)} geldi, müşteriye haber verilmedi`,
      tarih: x.bildirim_tarihi ? gunEkle(gunISO(x.bildirim_tarihi), SIPARIS_TEKRAR_GUN) : (x.gelis_tarihi ?? bugun), siparis: x,
      ilgili: { tablo: 'siparisler', id: x.id, kod: x.kod }, yol: `/siparisler?ac=${x.id}`, islemler: siparisIslem(x.kalemler),
    })
  }

  // Uzun süredir gelmeyen: son işlemi 11–24 ay önce olan bireysel ve kurumsal müşteriler
  const son = new Map()
  const isle = (id, t) => id && t && (!son.has(id) || son.get(id) < t) && son.set(id, t)
  for (const m of musteriler.veri) isle(m.id, gunISO(m.olusturma))
  for (const x of otel.veri) {
    isle(x.musteri_id, x.teslim_tarihi ?? x.giris_tarihi)
    if (x.durum === 'depoda') isle(x.musteri_id, bugun)
  }
  for (const t of testler.veri) isle(t.musteri_id, gunISO(t.test_tarihi))
  for (const r of randevular.veri) if (r.tarih <= bugun) isle(r.musteri_id, r.tarih)
  for (const t of teklifler.veri) isle(t.musteri_id, gunISO(t.olusturma))
  for (const t of talepler.veri) isle(t.musteri_id, gunISO(t.olusturma))
  for (const x of siparisler.veri) isle(x.musteri_id, x.siparis_tarihi)
  for (const m of musteriler.veri) {
    if (m.tur === 'bayi') continue
    const g = gunFarki(son.get(m.id), bugun)
    if (g < GELMEYEN_GUN[0] || g > GELMEYEN_GUN[1]) continue
    ekle({ anahtar: `musteriler:${m.id}`, konu: 'gelmeyen', musteri_id: m.id, ad: m.ad, telefon: m.telefon, neden: `Son işlem ${tarih(son.get(m.id))} (${Math.round(g / 30)} ay önce)`, tarih: gunEkle(son.get(m.id), GELMEYEN_GUN[0]), yol: `/musteriler/${m.id}` }, SESSIZ_GUN)
  }

  // Elle eklenen hatırlatmalar
  const planli = []
  for (const a of aramalar.veri) {
    if (a.konu !== 'hatirlatma' || SONUCLAR[a.sonuc]?.son) continue
    const k = { anahtar: a.anahtar, konu: 'hatirlatma', elle: a, musteri_id: a.musteri_id, ad: a.ad, telefon: a.telefon, neden: a.aciklama, tarih: a.sonraki ?? gunISO(a.olusturma), deneme: a.deneme ?? 0, sonDeneme: a.sonuc ? a : null, yol: a.musteri_id ? `/musteriler/${a.musteri_id}` : null }
    ;((a.sonraki ?? bugun) <= bugun ? liste : planli).push(k)
  }

  liste.sort((a, b) => SIRA.indexOf(a.konu) - SIRA.indexOf(b.konu) || (a.tarih < b.tarih ? -1 : 1))
  planli.sort((a, b) => (a.tarih < b.tarih ? -1 : 1))
  return { liste, planli, yukleniyor: false, hata: null, kullanici }
}

/** WhatsApp için hazır metin */
export function aramaMesaji(k, firma, personel) {
  const kim = personel ? `ben ${personel.split(' ')[0]}, ${denEki(firma.ad)}` : `${denEki(firma.ad)} yazıyoruz`
  const merhaba = `Merhaba ${k.ad}, ${kim}.`
  if (k.konu === 'siparis') return geldiMesaji(k.siparis, firma, personel)
  if (k.konu === 'mevsim') return `${merhaba} ${k.plaka} plakalı aracınızın ${MEVSIM[k.mevsim].toLocaleLowerCase('tr')} lastikleri bizde. Mevsim değişimi için size uygun bir gün ayarlayalım mı?`
  if (k.konu === 'aku' && k.alt === 'satis') return `${merhaba} ${tarih(k.testTarihi)} tarihinde ${k.plaka} plakalı aracınızın aküsünü test etmiş, değişim önermiştik. Aküyü değiştirdiniz mi? İsterseniz fiyat verip montaj için gün ayarlayalım.`
  if (k.konu === 'aku') return `${merhaba} ${tarih(k.testTarihi)} tarihinde ${k.plaka} plakalı aracınızın aküsünü şarj etmiştik. Araç sorunsuz çalışıyor mu? Kontrol için uğramak isterseniz gün ayarlayalım.`
  if (k.konu === 'teklif') return `${merhaba} ${tarih(k.gonderim)} tarihinde gönderdiğimiz ${k.teklifKod} numaralı teklifle ilgili sorunuz varsa yardımcı olalım.`
  if (k.konu === 'gelmeyen') return `${merhaba} Aracınızın lastik ve akü kontrolü için uygun bir gün ayarlayalım mı?`
  return merhaba
}
