/* ==========================================================================
   Demo verisi: TAMAMEN KURGUSAL. Kişi, telefon, plaka ve fatura numaraları
   uydurmadır; gerçek bir müşteriye ait değildir. Tarihler bugüne göre üretilir.
   Aynı tohumla her seferinde aynı veri çıkar (ekran görüntüleri tutarlı olsun).
   ========================================================================== */

import { sonucOner } from '../moduller/aku/aku-kurallar'
import { gunEkle, gunFarki, gunISO, gunUzun, isoGun } from './bicim'
import { subeId, ticariTohum } from './demo-ticari'

/** Demo verisinin biçimi değişince artar; tarayıcıdaki eski demo verisi yeniden üretilir */
export const DEMO_SURUM = 8

export function rastgele(tohum) {
  let a = tohum >>> 0
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    r,
    tam: (a, b) => a + Math.floor(r() * (b - a + 1)),
    sec: (d) => d[Math.floor(r() * d.length)],
    olasi: (p) => r() < p,
  }
}

const ADLAR = ['Ayşe', 'Mehmet', 'Fatma', 'Mustafa', 'Elif', 'Ahmet', 'Zeynep', 'Ali', 'Emine', 'Hüseyin', 'Merve', 'Hasan', 'Esra', 'İbrahim', 'Büşra', 'Murat', 'Hatice', 'Emre', 'Gizem', 'Oğuz', 'Seda', 'Cem', 'Derya', 'Kaan', 'Tuğba', 'Serkan', 'Ece', 'Volkan', 'Pınar', 'Barış']
const SOYADLAR = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Öztürk', 'Aydın', 'Özdemir', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Koç', 'Kurt', 'Özkan', 'Şimşek', 'Polat', 'Erdoğan', 'Güneş', 'Ateş', 'Tekin', 'Acar']
const ARACLAR = [
  ['Fiat', 'Egea', '195/65 R15', '60 Ah 540 A'],
  ['Renault', 'Clio', '195/55 R16', '60 Ah 540 A'],
  ['Toyota', 'Corolla', '205/55 R16', '60 Ah 540 A'],
  ['Volkswagen', 'Passat', '215/55 R17', '72 Ah 680 A'],
  ['Ford', 'Transit', '215/65 R16C', '100 Ah 830 A'],
  ['Fiat', 'Doblo', '195/60 R16C', '72 Ah 680 A'],
  ['Hyundai', 'i20', '185/65 R15', '50 Ah 450 A'],
  ['Dacia', 'Duster', '215/65 R16', '60 Ah 540 A'],
  ['Peugeot', '3008', '225/55 R18', '70 Ah 760 A'],
  ['Ford', 'Focus', '205/55 R16', '60 Ah 540 A'],
  ['Renault', 'Megane', '205/55 R16', '60 Ah 540 A'],
  ['Volkswagen', 'Caddy', '205/55 R16', '72 Ah 680 A'],
  ['Toyota', 'C-HR', '225/50 R18', '60 Ah 540 A'],
  ['Fiat', 'Fiorino', '185/65 R15', '60 Ah 540 A'],
]
const HARFLER = 'ABCDEFGHJKLMNPRSTUVYZ'

// Fiyat listesi (TEMSİLÎ, KDV dahil): [kategori, ad, fiyat, birim, sitede, açıklama]
const FIYATLAR = [
  ['Montaj ve balans', 'Lastik değişimi ve balans (13–16 inç)', 1200, 'takım', true, '4 lastik, sökme–takma ve balans'],
  ['Montaj ve balans', 'Lastik değişimi ve balans (17–19 inç)', 1600, 'takım', true, '4 lastik, sökme–takma ve balans'],
  ['Montaj ve balans', 'Balans', 250, 'adet', true],
  ['Montaj ve balans', 'Sibop değişimi', 100, 'adet', true],
  ['Montaj ve balans', 'Azot dolumu', 200, 'takım', true, '4 lastik'],
  ['Ön düzen', 'Ön düzen ayarı', 900, 'işlem', true],
  ['Ön düzen', '3D ön düzen ayarı', 1200, 'işlem', true],
  ['Lastik oteli', 'Lastik saklama (bir sezon)', 1500, 'takım', true, '4 lastik, raflı depoda'],
  ['Jant', 'Jant doğrultma', 1000, 'adet', true],
  ['Jant', 'Jant boyama', 1500, 'adet', false],
  ['Akü', 'Akü 50 Ah 450 A', 3450, 'adet', false],
  ['Akü', 'Akü 60 Ah 540 A', 3950, 'adet', false],
  ['Akü', 'Akü 72 Ah 680 A', 4900, 'adet', false],
  ['Akü', 'Akü 100 Ah 830 A', 6900, 'adet', false],
]

export const DEMO_KULLANICILAR = [
  { id: '00000000-0000-4000-8000-000000000001', ad: 'Selin Aydın', rol: 'yonetici', aktif: true, eposta: 'selin.aydin@example.com' },
  { id: '00000000-0000-4000-8000-000000000002', ad: 'Burak Şen', rol: 'tezgah', aktif: true, eposta: 'burak.sen@example.com' },
  { id: '00000000-0000-4000-8000-000000000003', ad: 'Kemal Yıldız', rol: 'atolye', aktif: true, eposta: 'kemal.yildiz@example.com' },
  { id: '00000000-0000-4000-8000-000000000004', ad: 'Derya Koç', rol: 'muhasebe', aktif: true, eposta: 'derya.koc@example.com' },
]

/** Demo kullanıcıları; şubesi olan firmada tezgâh ve atölye bir şubede çalışır, yönetici ve muhasebe hepsini görür */
export function demoKullanicilar(firma) {
  const D = firma.demo ?? {}
  return DEMO_KULLANICILAR.map((k) => {
    const i = (D.subeler ?? []).findIndex((s) => s.kod === D.kullaniciSube?.[k.rol])
    return { ...k, sube_id: i < 0 ? null : subeId(i) }
  })
}

/* Firma ayarları: saatler ve kısa gün/tatil. Yılbaşı bugünden sonraki ilk 31 Aralık'a göre. */
function demoAyar(simdi, saatler, kapanis31) {
  const bugun = gunISO(simdi)
  const y = +bugun.slice(0, 4)
  const arife = bugun <= `${y}-12-31` ? `${y}-12-31` : `${y + 1}-12-31`
  const yilbasi = `${+arife.slice(0, 4) + 1}-01-01`
  return {
    calisma_saatleri: saatler,
    ozel_gunler: [
      { tarih: arife, ad: 'Yılbaşı arifesi', kapali: false, acilis: saatler[isoGun(arife)]?.[0] ?? '08:30', kapanis: kapanis31 },
      { tarih: yilbasi, ad: 'Yılbaşı', kapali: true },
    ],
    duyuru: { aktif: true, metin: `${gunUzun(arife)} ${kapanis31.replace(':', '.')}’e kadar açığız, 1 Ocak’ta kapalıyız.`, baslangic: gunEkle(arife, -21), bitis: yilbasi },
    randevu: { sitede_acik: true, aralik_dk: 30, kapasite: 2, ileri_gun: 30, en_erken_saat: 2 },
  }
}

const davetler = (simdi) => [{ id: '00000000-0000-4000-8000-000000000010', eposta: 'mert.demir@example.com', ad: 'Mert Demir', rol: 'atolye', davet_eden: DEMO_KULLANICILAR[0].id, olusturma: new Date(simdi - 2 * 864e5).toISOString() }]

/* Yalnız web sitesi bölümü olan firma. Fiyat ve kampanyalar TEMSİLÎ (kurgusal). */
function webTohum(firma, simdi) {
  const D = firma.demo
  const bugun = gunISO(simdi)
  const iso = simdi.toISOString()
  let n = 0
  const id = () => `00000000-0000-4000-9100-${String(++n).padStart(12, '0')}`
  return {
    surum: DEMO_SURUM,
    gun: bugun,
    sayac: {},
    // Bu firmanın randevusu kendi sitesindeki sistemden yürür; buradan siteye randevu açılmaz
    firma: [{ id: 1, ad: firma.ad, ayarlar: { ...demoAyar(simdi, D.saatler, D.kapanis31), randevu: { sitede_acik: false, aralik_dk: 30, kapasite: 2, ileri_gun: 30, en_erken_saat: 2 } } }],
    profiller: demoKullanicilar(firma),
    davetler: davetler(simdi),
    fiyat_listesi: D.fiyatlar.map(([kategori, ad, fiyat, birim, sitede, aciklama = null]) => ({ id: id(), kategori, ad, aciklama, fiyat, birim, kdv: 20, sitede, aktif: true, sira: n, olusturma: iso, guncelleme: iso })),
    kampanyalar: kampanyaUret(D.kampanyalar, bugun, id, () => iso),
  }
}

/** [{ baslik, metin, dugme, bas, bit (bugünden gün), yayinda }] → kampanya kayıtları */
function kampanyaUret(liste, bugun, id, isoOnce) {
  return liste.map((k, i) => ({
    id: id(), baslik: k.baslik, metin: k.metin, gorsel: null, dugme: k.dugme, baglanti: null, baslangic: k.bas == null ? null : gunEkle(bugun, k.bas), bitis: k.bit == null ? null : gunEkle(bugun, k.bit),
    yayinda: k.yayinda, sira: i + 1, olusturma: isoOnce(), guncelleme: isoOnce(),
  }))
}

export function demoTohum(firma, simdi = new Date()) {
  const D = firma.demo
  if (D.yalnizWeb) return webTohum(firma, simdi)
  const KURUMSAL = D.kurumsal
  const LASTIK_MARKA = D.lastikMarka
  const akuVar = firma.paketler.includes('aku')
  const servisVar = firma.paketler.includes('servis')
  const { r, tam, sec, olasi } = rastgele(D.tohum)
  let idSayac = 0
  const id = () => `00000000-0000-4000-9000-${String(++idSayac).padStart(12, '0')}`
  const gunOnce = (g, saatAralik = [9, 18]) => {
    const d = new Date(simdi)
    d.setDate(d.getDate() - g)
    d.setHours(tam(...saatAralik), tam(0, 59), 0, 0)
    if (d > simdi) d.setTime(simdi.getTime() - tam(5, 90) * 60000)
    return d
  }
  const iso = (d) => d.toISOString()
  const gun = (d) => d.toISOString().slice(0, 10)
  // 0500 hiçbir operatöre verilmedi: demoda Ara ya da WhatsApp'a basılırsa gerçek birine gitmez (tam(0, 9) dizilimi korur)
  const telefon = () => (tam(0, 9), `500${String(tam(0, 9999999)).padStart(7, '0')}`)
  const plaka = () => `35 ${Array.from({ length: tam(1, 3) }, () => sec(HARFLER)).join('')} ${tam(10, 9999)}`
  const kisi = () => `${sec(ADLAR)} ${sec(SOYADLAR)}`
  const [tezgah, atolye] = [DEMO_KULLANICILAR[1].id, DEMO_KULLANICILAR[2].id]

  // Müşteriler ve araçlar
  const musteriler = []
  const araclar = []
  const kullanilanPlaka = new Set()
  const yeniPlaka = () => {
    let p
    do p = plaka()
    while (kullanilanPlaka.has(p))
    kullanilanPlaka.add(p)
    return p
  }
  for (let i = 0; i < D.musteriSayisi; i++) {
    const kurum = i < KURUMSAL.length ? KURUMSAL[i] : null
    const olus = gunOnce(tam(20, 900))
    const m = { id: id(), ad: kurum ? kurum[0] : kisi(), tur: kurum ? kurum[1] : 'bireysel', telefon: telefon(), eposta: null, vergi_no: null, mikro_cari_kodu: null, notlar: null, olusturma: iso(olus), guncelleme: iso(olus) }
    musteriler.push(m)
    const aracSayisi = kurum ? tam(2, 4) : olasi(0.12) ? 2 : 1
    for (let j = 0; j < aracSayisi; j++) {
      const [marka, model, ebat, aku] = kurum?.[1] === 'kurumsal' ? sec([ARACLAR[4], ARACLAR[5], ARACLAR[11], ARACLAR[13]]) : sec(ARACLAR)
      araclar.push({ id: id(), musteri_id: m.id, plaka: yeniPlaka(), marka, model, yil: tam(2012, 2025), lastik_ebadi: ebat, aku_tipi: aku, notlar: null, olusturma: m.olusturma, guncelleme: m.olusturma })
    }
  }
  const bireyselArac = araclar.filter((a) => musteriler.find((m) => m.id === a.musteri_id).tur !== 'bayi')
  const musteriOf = (a) => musteriler.find((m) => m.id === a.musteri_id)
  // Bir yıldır uğramayan birkaç müşteri: başka kayda bağlanmaz, "Uzun süredir gelmeyen" listesinde görünür
  for (let i = 0; i < 4; i++) {
    const olus = gunOnce(tam(345, 690))
    const m = { id: id(), ad: kisi(), tur: 'bireysel', telefon: telefon(), eposta: null, vergi_no: null, mikro_cari_kodu: null, notlar: null, olusturma: iso(olus), guncelleme: iso(olus) }
    musteriler.push(m)
    const [marka, model, ebat, aku] = sec(ARACLAR)
    araclar.push({ id: id(), musteri_id: m.id, plaka: yeniPlaka(), marka, model, yil: tam(2012, 2025), lastik_ebadi: ebat, aku_tipi: aku, notlar: null, olusturma: m.olusturma, guncelleme: m.olusturma })
  }

  // Akü testleri: son 35 gün, Pazar hariç
  const aku_testleri = []
  let akuNo = 0
  for (let g = akuVar ? 35 : -1; g >= 0; g--) {
    const d0 = gunOnce(g)
    if (d0.getDay() === 0) continue
    const adet = g === 0 ? 3 : tam(0, 4)
    for (let k = 0; k < adet; k++) {
      const a = sec(bireyselArac)
      const t = g === 0 ? new Date(simdi.getTime() - tam(20, 200) * 60000) : gunOnce(g)
      const [ah, cca] = a.aku_tipi.match(/\d+/g).map(Number)
      const saglik = Math.max(8, Math.min(100, Math.round(olasi(0.3) ? tam(15, 55) : tam(60, 100))))
      const sarj = tam(saglik < 50 ? 30 : 55, 100)
      const voltaj = +(11.6 + (sarj / 100) * 1.1 + (r() - 0.5) * 0.15).toFixed(2)
      const olculen = Math.round(cca * (0.35 + (saglik / 100) * 0.7) * (0.95 + r() * 0.1))
      const sonuc = sonucOner({ saglik, sarj, voltaj, olculen_cca: olculen, nominal_cca: cca }).sonuc
      const garanti = (sonuc === 'degistir' || sonuc === 'arizali') && olasi(0.45)
      let garanti_karari = null
      let aciklama = null
      if (garanti) {
        if (g <= 4) garanti_karari = 'beklemede'
        else if (olasi(0.7)) {
          garanti_karari = 'degisim'
          aciklama = 'Hücre arızası; akü garanti kapsamında yenisiyle değiştirildi.'
        } else {
          garanti_karari = 'kabul_edilmedi'
          aciklama = `Akü derin deşarj olmuş (${String(voltaj).replace('.', ',')} V). Araçta ${tam(80, 160)} mA kaçak akım ölçüldü; arıza kullanım kaynaklı, garanti dışı.`
        }
      } else if (sonuc === 'sarj') aciklama = 'Akü şarj edildi, şarj sonrası tekrar ölçüldü.'
      akuNo++
      aku_testleri.push({
        id: id(), kod: `AT-${String(akuNo).padStart(5, '0')}`, musteri_id: a.musteri_id, arac_id: a.id, plaka: a.plaka,
        aku_marka: olasi(0.82) ? (D.akuTestMarka?.[0] ?? 'İnci Akü') : sec(D.akuTestMarka ?? ['Mutlu', 'Varta', 'Bosch']), aku_model: a.aku_tipi, kapasite_ah: ah, nominal_cca: cca,
        voltaj, olculen_cca: olculen, saglik, sarj, sarj_sistemi: olasi(0.9) ? 'normal' : 'dusuk', sonuc, garanti,
        fatura_no: garanti ? `EF${tam(2024, 2026)}${String(tam(1, 99999)).padStart(6, '0')}` : null,
        satis_tarihi: garanti ? gun(gunOnce(tam(120, 700))) : null, garanti_karari, aciklama,
        test_eden: olasi(0.6) ? atolye : tezgah, test_tarihi: iso(t), olusturma: iso(t), guncelleme: iso(t),
      })
    }
  }

  // Talepler: son 12 gün
  const talepler = []
  const DURUMLAR = ['kazanildi', 'kazanildi', 'kazanildi', 'teklif', 'teklif', 'ulasildi', 'kaybedildi', 'kaybedildi']
  for (let i = 0; i < 30; i++) {
    const g = i < 5 ? tam(0, 1) : tam(1, 12)
    const t = gunOnce(g, [8, 21])
    const konu = sec(servisVar ? ['lastik', 'lastik', 'lastik', 'lastik', 'aku', 'aku', 'servis', 'jant', 'lastik_oteli'] : ['lastik', 'lastik', 'lastik', 'lastik', 'lastik', 'aku', 'servis', 'lastik_oteli'])
    const kayitli = olasi(0.3) ? sec(bireyselArac) : null
    const a = kayitli ?? { ...sec(ARACLAR).reduce((o, v, j) => ({ ...o, [['marka', 'model', 'lastik_ebadi', 'aku_tipi'][j]]: v }), {}), plaka: olasi(0.6) ? yeniPlaka() : null }
    const ayrinti =
      konu === 'lastik'
        ? { ebat: a.lastik_ebadi, adet: sec([2, 4, 4, 4]), mevsim: sec(['Kış', 'Kış', 'Dört mevsim', 'Yaz']), ...(olasi(0.4) ? { marka: sec(D.teklifMarka) } : {}) }
        : konu === 'aku'
          ? { arac: `${a.marka} ${a.model} ${tam(2013, 2024)}` }
          : konu === 'servis'
            ? { islem: sec(['Ön düzen', 'Balans', 'Periyodik bakım', 'Fren']) , arac: `${a.marka} ${a.model}` }
            : konu === 'jant'
              ? { islem: 'Jant doğrultma', jant: sec(['15 inç', '16 inç']) }
              : { islem: 'Lastik saklama', ebat: a.lastik_ebadi }
    const durum = i < 5 ? 'yeni' : sec(DURUMLAR)
    talepler.push({
      id: id(), kod: `T-${Math.floor(r() * 0xffffff).toString(16).toUpperCase().padStart(6, '0')}`,
      kaynak: sec(['web', 'web', 'web', 'whatsapp', 'whatsapp', 'telefon']), konu,
      ad: kayitli ? musteriOf(kayitli).ad : kisi(), telefon: kayitli ? musteriOf(kayitli).telefon : telefon(), plaka: a.plaka ?? null,
      ayrinti, mesaj: olasi(0.35) ? sec(['Bugün takılabilir mi?', 'Fiyat ve stok durumu nedir?', 'Cumartesi gelebilirim.', 'Akü sabah çalıştırmıyor.', 'Kurumsal fatura gerekiyor.']) : null,
      durum, sonuc_notu: durum === 'kaybedildi' ? sec(['Fiyat yüksek bulundu.', 'Ulaşılamadı.', 'Başka yerden aldı.']) : durum === 'kazanildi' ? 'Montaj yapıldı.' : null,
      atanan: durum === 'yeni' ? null : tezgah, musteri_id: kayitli?.musteri_id ?? null,
      olusturma: iso(t), guncelleme: iso(t),
    })
  }

  // Lastik oteli
  const lastik_oteli = []
  let otelNo = 0
  const yil = simdi.getFullYear()
  const raf = () => `${sec('ABCD')}-${String(tam(1, 14)).padStart(2, '0')}`
  const dot = (yasMax) => `${String(tam(1, 52)).padStart(2, '0')}${String((yil % 100) - tam(0, yasMax)).padStart(2, '0')}`
  // Hatırlatma: kış lastiği bırakan müşteriye 1 Kasım, yaz lastiği bırakana 1 Nisan (girişten sonraki ilk)
  const sonraki = (d, ay) => {
    const y = d.getFullYear()
    const aday = `${y}-${ay}-01`
    return gun(d) < aday ? aday : `${y + 1}-${ay}-01`
  }
  // Bir aracın depoda en fazla bir seti olur (üzerinde biri, depoda biri)
  const depodaki = new Set()
  const ekleOtel = (mevsim, girisG, durum, teslimG) => {
    let a = sec(bireyselArac)
    for (let i = 0; durum === 'depoda' && depodaki.has(a.id) && i < 50; i++) a = sec(bireyselArac)
    if (durum === 'depoda') depodaki.add(a.id)
    const adet = olasi(0.9) ? 4 : 2
    const taban = mevsim === 'kis' ? tam(40, 75) / 10 : tam(30, 70) / 10
    const giris = gunOnce(girisG)
    const hatirlatma = sonraki(giris, mevsim === 'kis' ? '11' : '04')
    otelNo++
    lastik_oteli.push({
      id: id(), kod: `LO-${String(otelNo).padStart(4, '0')}`, musteri_id: a.musteri_id, arac_id: a.id, plaka: a.plaka,
      ebat: a.lastik_ebadi, marka: sec(LASTIK_MARKA), adet, mevsim, jantli: olasi(0.35),
      dis_derinligi: Array.from({ length: adet }, () => +Math.max(1.4, taban + (r() - 0.5) * 0.8).toFixed(1)),
      dot: Array.from({ length: adet }, () => dot(5)), raf: raf(), durum,
      giris_tarihi: gun(giris), teslim_tarihi: teslimG != null ? gun(gunOnce(teslimG)) : null, hatirlatma_tarihi: hatirlatma,
      notlar: olasi(0.1) ? 'Bir lastikte yanak çatlağı var, müşteriye bildirildi.' : null,
      olusturma: iso(giris), guncelleme: iso(giris),
    })
  }
  for (let i = 0; i < 9; i++) ekleOtel('kis', tam(200, 240), 'teslim', tam(10, 45))
  for (let i = 0; i < 6; i++) ekleOtel('kis', tam(200, 240), 'depoda')
  for (let i = 0; i < 31; i++) ekleOtel('yaz', tam(1, 70), 'depoda')

  // Fiyat listesi (TEMSİLÎ fiyatlar, KDV dahil)
  const iso0 = iso(simdi)
  const fiyat_listesi = []
  const fiyat = (kategori, ad, fiyat, birim, sitede, aciklama = null) => fiyat_listesi.push({ id: id(), kategori, ad, aciklama, fiyat, birim, kdv: 20, sitede, aktif: true, sira: fiyat_listesi.length, olusturma: iso0, guncelleme: iso(gunOnce(9)) })
  for (const f of D.fiyatlar ?? FIYATLAR) fiyat(...f)
  const fiyatBul = (ad) => fiyat_listesi.find((f) => f.ad === ad)

  // Kampanyalar
  const bugunISO = gunISO(simdi)
  const kampanyalar = D.kampanyalar ? kampanyaUret(D.kampanyalar, bugunISO, id, () => iso(gunOnce(6))) : [
    { id: id(), baslik: 'Kış lastiğinde montaj ve balans bizden', metin: '4 adet kış lastiği alımında montaj ve balans ücreti alınmaz.', gorsel: null, dugme: 'whatsapp', baglanti: null, baslangic: gunEkle(bugunISO, -20), bitis: `${+bugunISO.slice(0, 4) + (bugunISO.slice(5, 7) > '01' ? 1 : 0)}-01-31`, yayinda: true, sira: 1, olusturma: iso(gunOnce(20)), guncelleme: iso(gunOnce(20)) },
    { id: id(), baslik: 'Yaz lastikleriniz lastik otelinde', metin: 'Kışa geçerken yaz lastiklerinizi raflı depomuzda saklıyoruz. Diş derinliği ve üretim tarihi kayda geçer, etiketlenir.', gorsel: null, dugme: 'randevu', baglanti: null, baslangic: null, bitis: null, yayinda: true, sira: 2, olusturma: iso(gunOnce(40)), guncelleme: iso(gunOnce(40)) },
    { id: id(), baslik: 'Akü testi', metin: 'Aracınızın aküsünü ve şarj sistemini ölçüyoruz, sonucu yazılı rapor olarak veriyoruz.', gorsel: null, dugme: 'randevu', baglanti: null, baslangic: null, bitis: null, yayinda: false, sira: 3, olusturma: iso(gunOnce(3)), guncelleme: iso(gunOnce(3)) },
  ]

  // Randevular: geçen hafta + önümüzdeki 10 gün
  const saatler = D.saatler ?? { 1: ['08:30', '18:30'], 2: ['08:30', '18:30'], 3: ['08:30', '18:30'], 4: ['08:30', '18:30'], 5: ['08:30', '18:30'], 6: ['08:30', '18:30'], 7: null }
  const ayarlar = demoAyar(simdi, saatler, '13:00')
  const randevular = []
  const ISLEM_SET = [['lastik', 'balans'], ['lastik', 'balans'], ['mevsim', 'balans'], ['mevsim'], ['rot'], ['aku'], ['lastik', 'balans', 'rot'], ['jant'], ['balans']]
  const simdiSaat = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(simdi)
  let yeniWeb = 0
  for (let g = -7; g <= 10; g++) {
    const t = gunEkle(bugunISO, g)
    const oz = ayarlar.ozel_gunler.find((o) => o.tarih === t)
    const s = oz ? (oz.kapali ? null : [oz.acilis, oz.kapanis]) : saatler[isoGun(t)]
    if (!s) continue
    const dilim = []
    for (let m = +s[0].slice(0, 2) * 60 + +s[0].slice(3); m + 30 <= +s[1].slice(0, 2) * 60 + +s[1].slice(3); m += 30) dilim.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
    const adet = g < 0 ? tam(3, 6) : g === 0 ? 6 : g <= 3 ? tam(2, 5) : tam(0, 3)
    const dolu = {}
    for (let k = 0; k < adet; k++) {
      let saat
      let deneme = 0
      do saat = sec(dilim)
      while ((dolu[saat] ?? 0) >= 2 && ++deneme < 20)
      dolu[saat] = (dolu[saat] ?? 0) + 1
      const kayitli = olasi(0.6) ? sec(bireyselArac) : null
      const m = kayitli ? musteriOf(kayitli) : null
      const kaynak = sec(['web', 'web', 'web', 'telefon', 'telefon', 'whatsapp', 'whatsapp', 'tezgah'])
      const gecmis = t < bugunISO || (t === bugunISO && saat < simdiSaat)
      let durum = gecmis ? sec(['geldi', 'geldi', 'geldi', 'geldi', 'geldi', 'geldi', 'gelmedi', 'iptal']) : 'onaylandi'
      if (!gecmis && g >= 1 && g <= 4 && kaynak === 'web' && yeniWeb < 3) {
        durum = 'yeni'
        yeniWeb++
      }
      const olus = gunOnce(Math.max(0, -g) + tam(1, 6))
      randevular.push({
        id: id(), kod: `R-${Math.floor(r() * 0xffffff).toString(16).toUpperCase().padStart(6, '0')}`, kaynak, tarih: t, saat,
        islemler: sec(ISLEM_SET), ad: m ? m.ad : kisi(), telefon: m ? m.telefon : telefon(), plaka: kayitli ? kayitli.plaka : olasi(0.5) ? yeniPlaka() : null,
        musteri_id: m?.id ?? null, arac_id: kayitli?.id ?? null, ilgili: null,
        musteri_notu: kaynak === 'web' && olasi(0.4) ? sec(['Kış lastiğim sizde duruyor.', 'Balans titreşimi var.', 'Öğle arasında gelebilirim.', 'Kurumsal fatura istiyorum.']) : null,
        ic_not: durum === 'iptal' ? 'Müşteri aradı, iptal etti.' : null, durum, ulasilamadi: durum === 'yeni' && olasi(0.3) ? 1 : 0,
        atanan: durum === 'yeni' ? null : tezgah, olusturma: iso(olus), guncelleme: iso(olus),
      })
    }
  }

  // Teklifler: son 20 gün
  const teklifler = []
  let teklifNo = 0
  const lastikFiyat = (ebat) => ({ 15: 3200, 16: 3900, 17: 4800, 18: 5900 })[ebat.match(/R(\d+)/)?.[1]] ?? 3600
  for (let i = 0; i < 16; i++) {
    const g = i < 3 ? tam(0, 1) : tam(2, 20)
    const t = gunOnce(g)
    const a = sec(bireyselArac)
    const m = musteriOf(a)
    const tur = sec(['lastik', 'lastik', 'lastik', 'aku', 'rot'])
    const kalemler =
      tur === 'lastik'
        ? [
            { ad: `${sec(D.teklifMarka)} ${a.lastik_ebadi} ${sec(['kış', 'kış', 'dört mevsim'])} lastik`, adet: 4, birim: 'adet', fiyat: lastikFiyat(a.lastik_ebadi), iskonto: 0, kdv: 20 },
            { ad: fiyatBul('Lastik değişimi ve balans (13–16 inç)').ad, adet: 1, birim: 'takım', fiyat: 1200, iskonto: olasi(0.4) ? 100 : 0, kdv: 20 },
            ...(olasi(0.5) ? [{ ad: 'Sibop değişimi', adet: 4, birim: 'adet', fiyat: 100, iskonto: 0, kdv: 20 }] : []),
          ]
        : tur === 'aku'
          ? [{ ad: `Akü ${a.aku_tipi}`, adet: 1, birim: 'adet', fiyat: fiyatBul(`Akü ${a.aku_tipi}`)?.fiyat ?? 4200, iskonto: olasi(0.3) ? 5 : 0, kdv: 20 }]
          : [{ ad: 'Ön düzen ayarı', adet: 1, birim: 'işlem', fiyat: 900, iskonto: 0, kdv: 20 }, { ad: 'Balans', adet: 4, birim: 'adet', fiyat: 250, iskonto: 0, kdv: 20 }]
    const toplam = kalemler.reduce((s, k) => s + k.adet * k.fiyat * (1 - k.iskonto / 100), 0)
    const durum = i < 2 ? 'taslak' : i < 6 ? 'gonderildi' : sec(['kabul', 'kabul', 'kabul', 'red', 'red', 'gonderildi'])
    teklifNo++
    teklifler.push({
      id: id(), kod: `TK-${String(teklifNo).padStart(5, '0')}`, musteri_id: m.id, arac_id: a.id, talep_id: null, ad: m.ad, telefon: m.telefon, plaka: a.plaka,
      kalemler, kdv_dahil: true, toplam: Math.round(toplam * 100) / 100, gecerlilik: gunISO(new Date(t.getTime() + 7 * 86400000)), durum,
      gonderim_tarihi: durum === 'taslak' ? null : iso(new Date(t.getTime() + 20 * 60000)),
      red_nedeni: durum === 'red' ? sec(['Fiyat yüksek bulundu.', 'Başka yerden aldı.', 'Şimdilik ertelendi.']) : null,
      notlar: tur === 'lastik' ? 'Fiyatlar stok durumuna göredir.' : null, hazirlayan: tezgah, olusturma: iso(t), guncelleme: iso(t),
    })
  }
  teklifler.sort((a, b) => (a.olusturma < b.olusturma ? -1 : 1)).forEach((t, i) => (t.kod = `TK-${String(i + 1).padStart(5, '0')}`))

  // Aramalar: birkaç ulaşılamadı denemesi ve elle eklenmiş hatırlatmalar
  const aramalar = []
  const yaklasan = lastik_oteli.filter((x) => x.durum === 'depoda' && x.hatirlatma_tarihi <= gunEkle(bugunISO, 7)).slice(0, 2)
  for (const x of yaklasan) {
    const m = musteriOf(araclar.find((a) => a.id === x.arac_id))
    aramalar.push({ id: id(), konu: 'mevsim', anahtar: `lastik_oteli:${x.id}:${x.hatirlatma_tarihi}`, musteri_id: m.id, ad: m.ad, telefon: m.telefon, aciklama: null, sonuc: 'ulasilamadi', notu: 'Telefon kapalı.', sonraki: gunEkle(bugunISO, -1), deneme: 1, yapan: tezgah, olusturma: iso(gunOnce(3)), guncelleme: iso(gunOnce(3)) })
  }
  const kurum = musteriler.find((m) => m.tur === 'kurumsal')
  aramalar.push({ id: id(), konu: 'hatirlatma', anahtar: 'elle:1', musteri_id: kurum.id, ad: kurum.ad, telefon: kurum.telefon, aciklama: 'Filo için 12 adet kış lastiği fiyatı istediler, stok gelince aranacak.', sonuc: null, notu: null, sonraki: bugunISO, deneme: 0, yapan: tezgah, olusturma: iso(gunOnce(5)), guncelleme: iso(gunOnce(5)) })
  const bayi = musteriler.find((m) => m.tur === 'bayi')
  aramalar.push({ id: id(), konu: 'hatirlatma', anahtar: 'elle:2', musteri_id: bayi.id, ad: bayi.ad, telefon: bayi.telefon, aciklama: 'Ay sonu akü siparişini teyit et.', sonuc: null, notu: null, sonraki: gunEkle(bugunISO, 3), deneme: 0, yapan: tezgah, olusturma: iso(gunOnce(2)), guncelleme: iso(gunOnce(2)) })

  // Siparişler: stokta olmayan ürünler. Tedarikçi adları kurgusal.
  const TEDARIKCI = D.tedarikci ?? ['Anadolu Lastik Dağıtım', 'Ege Akü Sanayi', 'Marmara Jant Ticaret']
  const URUNLER = [
    [(a) => `${a.lastik_ebadi} kış lastiği`, 4, 0],
    [(a) => `${a.lastik_ebadi} yaz lastiği`, 4, 0],
    [(a) => `${a.lastik_ebadi} dört mevsim lastik`, 2, 0],
    [(a) => `${a.aku_tipi} akü`, 1, 1],
    ...(firma.urunTurleri.includes('jant') ? [[(a) => `${a.lastik_ebadi.match(/R(\d+)/)?.[1] ?? 16} inç alüminyum jant`, 4, 2]] : []),
  ]
  const siparisler = []
  const siparisEkle = (gunOnceSay, durum, ek = {}) => {
    const a = sec(bireyselArac)
    const m = musteriOf(a)
    const [ad, adet, ted] = sec(URUNLER)
    const tarih = gun(gunOnce(gunOnceSay))
    const s = {
      id: id(), kod: '', musteri_id: m.id, arac_id: a.id, ad: m.ad, telefon: m.telefon, plaka: a.plaka,
      kalemler: [{ ad: ad(a), adet }], tedarikci: TEDARIKCI[ted], siparis_tarihi: tarih, beklenen_tarih: gunEkle(tarih, tam(2, 5)),
      durum, gelis_tarihi: null, bildirim_tarihi: null, teslim_tarihi: null, kapora: olasi(0.4) ? tam(5, 20) * 100 : null, notlar: null, teklif_id: null,
      olusturan: tezgah, olusturma: iso(gunOnce(gunOnceSay)), guncelleme: iso(gunOnce(Math.max(0, gunOnceSay - 2))), ...ek,
    }
    if (['geldi', 'teslim'].includes(durum)) s.gelis_tarihi ??= gunEkle(tarih, tam(1, 4))
    if (durum === 'teslim') {
      s.bildirim_tarihi ??= iso(new Date(s.gelis_tarihi + 'T10:30:00'))
      s.teslim_tarihi ??= gunEkle(s.gelis_tarihi, tam(0, 3))
    }
    siparisler.push(s)
    return s
  }
  for (const g of [1, 2, 4]) siparisEkle(g, 'bekliyor')
  siparisEkle(9, 'bekliyor', { beklenen_tarih: gunEkle(bugunISO, -3), notlar: 'Tedarikçi stok teyidi bekliyor.' })
  siparisEkle(16, 'bekliyor', { beklenen_tarih: null })
  siparisEkle(3, 'geldi', { gelis_tarihi: bugunISO })
  siparisEkle(11, 'geldi', { gelis_tarihi: gunEkle(bugunISO, -7), bildirim_tarihi: iso(gunOnce(7)) })
  for (const g of [18, 26, 35, 47, 60, 82]) siparisEkle(g, 'teslim')
  siparisEkle(30, 'iptal', { notlar: 'Müşteri başka ebatta karar kıldı.' })
  // Kabul edilen bir teklifin siparişi
  const kabulTeklif = teklifler.find((t) => t.durum === 'kabul' && t.telefon)
  if (kabulTeklif) {
    const g = Math.max(1, gunFarki(gunISO(kabulTeklif.olusturma), bugunISO))
    siparisEkle(g, 'bekliyor', {
      musteri_id: kabulTeklif.musteri_id, arac_id: kabulTeklif.arac_id, ad: kabulTeklif.ad, telefon: kabulTeklif.telefon, plaka: kabulTeklif.plaka,
      kalemler: kabulTeklif.kalemler.filter((k) => !/işçilik|montaj|balans/i.test(k.ad)).slice(0, 2).map((k) => ({ ad: k.ad, adet: k.adet })),
      teklif_id: kabulTeklif.id, beklenen_tarih: gunEkle(bugunISO, 2),
    })
  }
  for (const s of siparisler) if (!s.kalemler.length) s.kalemler = [{ ad: 'Lastik', adet: 4 }]
  siparisler.sort((a, b) => (a.siparis_tarihi < b.siparis_tarihi ? -1 : 1)).forEach((s, i) => (s.kod = `SP-${String(i + 1).padStart(5, '0')}`))

  const ticari = ticariTohum(firma, simdi, { musteriler, araclar, randevular, fiyat_listesi })

  return {
    surum: DEMO_SURUM,
    gun: bugunISO,
    sayac: { ...ticari.sayac, aku: akuNo, otel: otelNo, teklif: teklifler.length, siparis: siparisler.length },
    firma: [{ id: 1, ad: firma.ad, ayarlar: { ...ayarlar, sadakat: D.sadakat } }],
    profiller: demoKullanicilar(firma),
    davetler: davetler(simdi),
    musteriler,
    araclar,
    talepler,
    aku_testleri,
    lastik_oteli,
    randevular,
    teklifler,
    aramalar,
    siparisler,
    fiyat_listesi,
    kampanyalar,
    ...ticari.tablolar,
  }
}
