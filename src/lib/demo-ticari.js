/* ==========================================================================
   Demo: şubeler, ürünler, stok, transferler, satışlar, görüşmeler, servis iş
   emirleri. TAMAMEN KURGUSAL: adetler, fiyatlar ve cirolar uydurmadır.
   Ayrı tohum kullanır; demo-veri.js'in ürettiği müşteri ve randevular değişmez.
   ========================================================================== */

import { DEMO_KULLANICILAR, rastgele } from './demo-veri'
import { gunEkle, gunISO, isoGun } from './bicim'
import { urunAdi } from '../moduller/stok/urun-kurallar'
import { hesapla } from '../moduller/teklifler/teklif-hesap'

export const subeId = (i) => `00000000-0000-4000-9300-${String(i + 1).padStart(12, '0')}`

const JANT_FIYAT = { 13: 2600, 14: 2900, 15: 3200, 16: 3900, 17: 4800, 18: 5900 }
const YUK_HIZ = { '185/65 R15': '88T', '195/65 R15': '91T', '195/55 R16': '87H', '205/55 R16': '91H', '215/55 R17': '98V', '225/50 R18': '99V', '215/65 R16C': '109/107T', '195/60 R16C': '99/97T', '315/80 R22.5': '156/150L', '295/80 R22.5': '154/149M', '385/65 R22.5': '160K', '315/70 R22.5': '156/150L' }
const yuvarla10 = (n) => Math.round(n / 10) * 10

export function ticariTohum(firma, simdi, { musteriler, araclar, randevular, fiyat_listesi }) {
  const bos = { tablolar: {}, sayac: {} }
  if (!firma.paketler.includes('stok')) return bos
  const D = firma.demo
  const { r, tam, sec, olasi } = rastgele(D.tohum * 7 + 11)
  let n = 0
  const id = () => `00000000-0000-4000-9400-${String(++n).padStart(12, '0')}`
  const iso0 = simdi.toISOString()
  const bugun = gunISO(simdi)
  const [yonetici, tezgah, atolye] = DEMO_KULLANICILAR.map((k) => k.id)
  const zaman = (gunOnce, dk) => {
    const d = new Date(simdi)
    d.setDate(d.getDate() - gunOnce)
    d.setHours(8, 30, 0, 0)
    d.setTime(d.getTime() + dk * 60000)
    return d
  }

  const subeler = D.subeler.map((s, i) => ({ id: subeId(i), kod: s.kod, ad: s.ad, tur: s.tur, adres: s.adres ?? null, telefon: s.telefon ?? null, randevu: s.randevu, aktif: true, sira: i, olusturma: iso0, guncelleme: iso0 }))
  const coklu = subeler.length > 1

  /* ------------------------------------------------------------ ürünler */
  const urunler = []
  const urun_maliyetleri = []
  const bosUrun = { ebat: null, mevsim: null, sinif: null, yuk_hiz: null, ah: null, cca: null, aku_tipi: null, jant_inc: null, bijon: null, malzeme: null }
  const urunEkle = (tur, u, marj) => {
    const k = { id: id(), kod: `${{ lastik: 'L', aku: 'A', jant: 'J' }[tur]}-${String(1001 + urunler.length)}`, tur, ...bosUrun, ...u, kdv: 20, aktif: true, olusturma: iso0, guncelleme: iso0 }
    urunler.push(k)
    urun_maliyetleri.push({ id: id(), urun_id: k.id, alis: Math.round((k.fiyat / 1.2) * marj), olusturma: iso0, guncelleme: iso0 })
    return k
  }
  for (const [marka, model, mevsim, kat] of D.lastik)
    for (const [ebat, sinif] of D.ebatlar) {
      if (sinif === 'ticari' && /PremiumContact|Ventus|Bravuris|UltraGrip|CrossClimate|I Fit/.test(model)) continue
      if (!(ebat === '205/55 R16') && olasi(0.2)) continue
      const inc = +ebat.match(/R(\d+)/)[1]
      urunEkle('lastik', { marka, model, ebat, mevsim, sinif, yuk_hiz: YUK_HIZ[ebat] ?? null, fiyat: yuvarla10(JANT_FIYAT[inc] * kat * (sinif === 'ticari' ? 1.15 : 1)) }, 0.74 + r() * 0.08)
    }
  for (const [marka, model, ebat, mevsim, sinif, fiyat] of D.ekUrun) urunEkle('lastik', { marka, model, ebat, mevsim, sinif, yuk_hiz: YUK_HIZ[ebat] ?? null, fiyat }, 0.78 + r() * 0.06)
  for (const [marka, ah, cca, aku_tipi, fiyat] of D.aku) urunEkle('aku', { marka, model: null, ah, cca, aku_tipi, fiyat }, 0.72 + r() * 0.06)
  for (const [marka, model, jant_inc, bijon, malzeme, fiyat] of D.jant) urunEkle('jant', { marka, model, jant_inc, bijon, malzeme, fiyat }, 0.7 + r() * 0.08)

  /* ------------------------------------------------------------ stok */
  const yy = simdi.getFullYear() % 100
  const dot = () => `${String(tam(5, 48)).padStart(2, '0')}${olasi(0.8) ? yy : yy - 1}`
  const stok = []
  const stokEkle = (u, i, adet) => stok.push({ id: id(), urun_id: u.id, sube_id: subeler[i].id, adet, raf: adet ? `${sec('ABCDE')}-${String(tam(1, 18)).padStart(2, '0')}` : null, dot: adet && u.tur === 'lastik' ? dot() : null, min_adet: adet || olasi(0.05) ? (u.tur === 'lastik' ? 4 : 2) : 0, olusturma: iso0, guncelleme: iso0 })
  for (const u of urunler)
    D.subeler.forEach((s, i) => {
      const agir = ['agir', 'forklift'].includes(u.sinif)
      let adet
      if (!coklu) adet = olasi(0.1) ? 0 : u.tur === 'lastik' ? tam(1, 7) * 4 - (olasi(0.3) ? 2 : 0) : u.tur === 'aku' ? tam(1, 14) : tam(1, 5) * 4
      else if (s.agirlik === 'depo') adet = olasi(0.04) ? 0 : agir ? tam(6, 40) : tam(6, 40) * 4
      else if (agir) adet = s.agirlik === 'agir' ? tam(2, 16) : olasi(0.75) ? 0 : tam(1, 6)
      else adet = olasi(s.agirlik === 'agir' ? 0.65 : 0.3) ? 0 : u.tur === 'aku' ? tam(1, 8) : tam(1, 6) * 4 - (olasi(0.3) ? 2 : 0)
      stokEkle(u, i, adet)
    })
  const stokOf = (urun_id, sube_id) => stok.find((x) => x.urun_id === urun_id && x.sube_id === sube_id)
  const bul = (marka, model, ebat) => urunler.find((u) => u.marka === marka && u.model === model && u.ebat === ebat)
  // Tanıtımda anlatılan örnek: tezgâhın şubesinde bitmiş, yakın şubede ve depoda var
  const depo = D.subeler.findIndex((s) => s.agirlik === 'depo')
  const ornek = D.ornekUrun ?? { marka: 'Continental', model: 'WinterContact TS 870', adetler: [2, 0, 4, 12, 96, 8] }
  if (coklu) {
    const u = bul(ornek.marka, ornek.model, '205/55 R16')
    ;ornek.adetler.forEach((a, i) => {
      const s = stokOf(u.id, subeler[i].id)
      Object.assign(s, { adet: a, raf: a ? (s.raf ?? `B-0${i + 2}`) : null, dot: a ? (s.dot ?? `36${yy}`) : null, min_adet: 4 })
    })
  }

  /* ------------------------------------------------------------ satışlar */
  const satislar = []
  const satis_maliyetleri = []
  const stok_hareketleri = []
  const maliyetOf = new Map(urun_maliyetleri.map((m) => [m.urun_id, m.alis]))
  const hizmet = (parca) => fiyat_listesi.find((f) => f.ad.startsWith(parca))
  const kalemUrun = (u, adet, iskonto = 0) => ({ urun_id: u.id, grup: u.tur, ad: urunAdi(u), adet, birim: 'adet', fiyat: u.fiyat, iskonto, kdv: 20 })
  const kalemHizmet = (parca, adet = 1) => {
    const f = hizmet(parca)
    return { grup: 'hizmet', ad: f.ad, adet, birim: f.birim, fiyat: f.fiyat, iskonto: 0, kdv: 20 }
  }
  const satisEkle = (g, dk, subeIdx, kalemler, m, odeme, ek = {}) => {
    const h = hesapla(kalemler, true)
    const t = zaman(g, dk).toISOString()
    const k = {
      id: id(), kod: '', tarih: gunISO(new Date(t)), sube_id: subeler[subeIdx].id, musteri_id: m?.id ?? null, ad: m?.ad ?? null, telefon: m?.telefon ?? null, plaka: m ? (araclar.find((a) => a.musteri_id === m.id)?.plaka ?? null) : null,
      kalemler, toplam: h.toplam, net: h.net, odeme, iptal: false, iptal_nedeni: null, teklif_id: null, is_emri_id: null, satan: tezgah, olusturma: t, guncelleme: t, ...ek,
    }
    satislar.push(k)
    satis_maliyetleri.push({ id: id(), satis_id: k.id, maliyet: kalemler.reduce((s, x) => s + (x.urun_id ? maliyetOf.get(x.urun_id) * x.adet : 0), 0), olusturma: t, guncelleme: t })
    if (g <= 12) for (const x of kalemler) if (x.urun_id) stok_hareketleri.push({ id: id(), urun_id: x.urun_id, sube_id: k.sube_id, tur: 'satis', adet: -x.adet, aciklama: null, satis_id: k.id, transfer_id: null, yapan: tezgah, olusturma: t, guncelleme: t })
    return k
  }
  const kurumsal = musteriler.filter((m) => m.tur !== 'bireysel')
  const bayiler = musteriler.filter((m) => m.tur === 'bayi')
  // Müşterilerin bir kısmı düzenli gelir: sadakat seviyeleri gerçekçi dağılsın (son dört kayıt uzun süredir gelmeyenlerdir)
  const bireysel = musteriler.filter((m) => m.tur === 'bireysel').slice(0, -4)
  const duzenli = bireysel.slice(0, 14)
  const alici = () => (olasi(0.35) ? sec(kurumsal) : olasi(0.35) ? sec(duzenli) : sec(bireysel))
  const gruplu = (tur, sinif) => urunler.filter((u) => u.tur === tur && (!sinif || sinif.includes(u.sinif)))
  const binek = gruplu('lastik', ['binek', 'ticari'])
  const binekKis = binek.filter((u) => u.mevsim !== 'yaz')
  const agirLastik = gruplu('lastik', ['agir', 'forklift'])
  const akuler = gruplu('aku').filter((u) => u.ah <= 100)
  const jantlar = gruplu('jant').filter((u) => u.jant_inc <= 18)
  const montaj = (u) => kalemHizmet(+u.ebat.match(/R(\d+)/)[1] <= 16 ? 'Lastik değişimi ve balans (13' : 'Lastik değişimi ve balans (17')
  const GUN_SONU = 590 // 08.30'dan 18.20'ye dakika
  // Bugünün satışları gün boyuna yazılır; saati gelmeyenler gösterilmez (veri.js ve demo-islevler.js)
  const gecenDk = Math.min(GUN_SONU, Math.round((simdi - zaman(0, 0)) / 60000))
  for (let g = 64; g >= 0; g--) {
    const hg = isoGun(gunEkle(bugun, -g))
    if (hg === 7) continue
    D.subeler.forEach((s, i) => {
      const tamGun = tam(...D.satisGunluk) * (s.oran ?? 1) * (hg === 6 ? 1.15 : hg === 1 ? 1.1 : 1)
      const adet = Math.max(1, Math.round(tamGun))
      for (let k = 0; k < adet; k++) {
        const dk = tam(5, GUN_SONU)
        if (s.agirlik === 'depo') {
          // Toptan: bayi ve filolara çok adetli satış
          const m = olasi(0.65) ? sec(bayiler) : sec(kurumsal)
          satisEkle(g, dk, i, Array.from({ length: tam(1, 2) }, () => kalemUrun(sec(olasi(0.2) ? agirLastik : binek), tam(1, 3) * 4, tam(6, 12))), m, sec(['cari', 'cari', 'havale']))
          continue
        }
        const m = olasi(0.26) ? alici() : null
        const agir = s.agirlik === 'agir' && olasi(0.5)
        const tur = agir ? 'agir' : duzenli.includes(m) && olasi(0.6) ? 'hizmet' : sec(firma.urunTurleri.includes('jant') ? ['lastik', 'lastik', 'lastik', 'aku', 'aku', 'hizmet', 'hizmet', 'jant'] : ['lastik', 'lastik', 'lastik', 'aku', 'hizmet', 'hizmet'])
        const kalemler =
          tur === 'agir'
            ? [kalemUrun(sec(agirLastik), sec([2, 2, 4, 6]), m ? 5 : 0), kalemHizmet('Kamyon lastiği', 2)]
            : tur === 'lastik'
              ? ((u, a) => [kalemUrun(u, a, m && olasi(0.3) ? 5 : 0), ...(a === 4 ? [montaj(u)] : [kalemHizmet('Balans', a)])])(sec(olasi(0.75) ? binekKis : binek), sec([1, 2, 2, 4, 4, 4, 4]))
              : tur === 'aku'
                ? [kalemUrun(sec(akuler), 1)]
                : tur === 'jant'
                  ? [kalemUrun(sec(jantlar), sec([1, 2, 4]))]
                  : [kalemHizmet(sec(['Ön düzen ayarı', 'Balans', 'Sibop']), 1), ...(olasi(0.3) ? [kalemHizmet('Balans', 4)] : [])]
        const odeme = m && m.tur !== 'bireysel' ? sec(['cari', 'cari', 'havale', 'kart']) : sec(['kart', 'kart', 'kart', 'kart', 'nakit', 'nakit', 'havale'])
        satisEkle(g, dk, i, kalemler, m, odeme)
      }
    })
  }

  // Yarısı uzun süredir gelmeyenler: yarım yıldan eski tek alışveriş
  for (const m of bireysel.slice(Math.round(bireysel.length * 0.45))) {
    const kayit = Math.floor((simdi - new Date(m.olusturma)) / 86400000)
    if (kayit < 200 || olasi(0.2)) continue
    const g = tam(190, Math.min(kayit - 1, 540))
    if (isoGun(gunEkle(bugun, -g)) === 7) continue
    const u = sec(binek)
    satisEkle(g, tam(5, GUN_SONU), coklu ? tam(0, 3) : 0, olasi(0.6) ? [kalemUrun(u, 4), montaj(u)] : [kalemHizmet('Ön düzen ayarı')], m, 'kart')
  }

  /* ------------------------------------------------------------ servis iş emirleri */
  const is_emirleri = []
  if (firma.paketler.includes('servis')) {
    const bireyselArac = araclar.filter((a) => musteriler.find((m) => m.id === a.musteri_id)?.tur !== 'bayi')
    const p = (ad, adet, fiyat, parca_no = null) => ({ tip: 'parca', ad, adet, birim: 'adet', fiyat, iskonto: 0, kdv: 20, parca_no })
    const l = (ad, adet, fiyat) => ({ tip: 'parca', ad, adet, birim: 'litre', fiyat, iskonto: 0, kdv: 20, parca_no: null })
    const i = (ad, fiyat) => ({ tip: 'iscilik', ad, adet: 1, birim: 'işlem', fiyat, iskonto: 0, kdv: 20, parca_no: null })
    const ISLER = [
      ['Periyodik bakım zamanı geldi.', () => [l('Motor yağı 5W-30', tam(4, 5), 620), p('Yağ filtresi', 1, 480), p('Hava filtresi', 1, 620), p('Polen filtresi', 1, 540), i('Periyodik bakım işçiliği', 1800)], 'bakim'],
      ['Frene basınca ses geliyor.', () => [p('Ön fren balatası (takım)', 1, 2400), ...(olasi(0.5) ? [p('Ön fren diski', 2, 1900)] : []), i('Ön fren değişimi işçiliği', 1200)], 'fren'],
      ['Direksiyon sağa çekiyor.', () => [p('Rot başı', 2, 780), i('Rot başı değişimi', 900), i('3D ön düzen ayarı', 1200)], 'alttakim'],
      ['Klima soğutmuyor.', () => [i('Klima gazı dolumu ve kaçak testi', 1750), p('Polen filtresi', 1, 540)], 'klima'],
      ['Önden takırtı geliyor, çukurda artıyor.', () => [p('Salıncak burcu', 2, 650), p('Amortisör takozu', 2, 890), i('Ön takım işçiliği', 2200)], 'alttakim'],
      ['Motor arıza lambası yanıyor.', () => [i('Arıza tespit (cihaz)', 750), p('Ateşleme bobini', 1, 2650), p('Buji', 4, 380), i('Değişim işçiliği', 900)], 'ariza'],
    ]
    const KONTROL = ['yag', 'antifriz', 'fren', 'lastik', 'aku', 'far', 'silecek', 'alttakim']
    let no = 0
    const kullanilan = new Set()
    const isEkle = (g, durum, ek = {}) => {
      let a = sec(bireyselArac)
      for (let d = 0; kullanilan.has(a.id) && d < 40; d++) a = sec(bireyselArac)
      kullanilan.add(a.id)
      const m = musteriler.find((x) => x.id === a.musteri_id)
      const [sikayet, uret] = sec(ISLER)
      const kalemler = durum === 'kabul' ? [] : uret()
      const kabul = zaman(g, g === 0 ? tam(2, Math.max(3, Math.min(120, gecenDk))) : tam(10, 300))
      if (kabul > simdi) kabul.setTime(simdi.getTime() - 20 * 60000)
      const km = tam(28, 190) * 1000 + tam(0, 999)
      const kontrol = durum === 'kabul' ? {} : Object.fromEntries(KONTROL.map((k) => [k, olasi(0.72) ? 'iyi' : olasi(0.7) ? 'dikkat' : 'degismeli']))
      const k = {
        id: id(), kod: `IE-${String(++no).padStart(5, '0')}`, musteri_id: m.id, arac_id: a.id, ad: m.ad, telefon: m.telefon, plaka: a.plaka, marka: a.marka, model: a.model, km, sikayet, durum, kalemler,
        toplam: hesapla(kalemler, true).toplam, kontrol, teknisyen: durum === 'kabul' ? null : sec(['Kemal Yıldız', 'Tolga Er', 'Sinan Uçar']), tahmini: ['teslim', 'iptal'].includes(durum) ? null : zaman(0, tam(5, 18) * 30 + (g === 0 ? 60 : 0)).toISOString(),
        sonraki_bakim_km: /Periyodik/.test(sikayet) ? Math.ceil(km / 1000) * 1000 + 15000 : null, sonraki_bakim_tarihi: /Periyodik/.test(sikayet) ? gunEkle(gunISO(kabul), 365) : null,
        teslim_tarihi: durum === 'teslim' ? new Date(kabul.getTime() + tam(120, 420) * 60000).toISOString() : null, notlar: null, satis_id: null, acan: atolye, olusturma: kabul.toISOString(), guncelleme: kabul.toISOString(), ...ek,
      }
      if (durum === 'teslim') {
        const dk = Math.min(GUN_SONU, Math.round((new Date(k.teslim_tarihi) - zaman(g, 0)) / 60000))
        const st = satisEkle(g, dk, 0, kalemler.map((x) => ({ grup: 'servis', ad: x.ad, adet: x.adet, birim: x.birim, fiyat: x.fiyat, iskonto: 0, kdv: 20 })), m, sec(['kart', 'kart', 'nakit', 'havale']), { is_emri_id: k.id, plaka: a.plaka })
        k.satis_id = st.id
      }
      is_emirleri.push(k)
    }
    for (let g = 48; g >= 2; g -= tam(1, 3)) if (isoGun(gunEkle(bugun, -g)) !== 7) isEkle(g, 'teslim')
    isEkle(2, 'parca', { notlar: 'Amortisör takozu yarın öğlen geliyor.' })
    isEkle(1, 'islemde')
    isEkle(1, 'hazir')
    isEkle(0, 'islemde')
    isEkle(0, 'hazir')
    isEkle(0, 'kabul')
    isEkle(0, 'kabul')
  }


  satislar.sort((a, b) => (a.olusturma < b.olusturma ? -1 : 1)).forEach((s, i) => (s.kod = `ST-${String(i + 1).padStart(5, '0')}`))

  // Mal girişleri
  for (const s of stok.filter((x) => x.adet > 0)) {
    if (!olasi(coklu ? 0.05 : 0.18)) continue
    const t = zaman(tam(1, 9), tam(20, 300)).toISOString()
    stok_hareketleri.push({ id: id(), urun_id: s.urun_id, sube_id: s.sube_id, tur: 'giris', adet: tam(1, 4) * 4, aciklama: 'Tedarikçiden geldi', satis_id: null, transfer_id: null, yapan: atolye, olusturma: t, guncelleme: t })
  }

  /* ------------------------------------------------------------ şubeler arası */
  const transferler = []
  if (coklu) {
    const trn = (u, kaynak, hedef, adet, durum, g, notu = null) => {
      const t = (saat) => new Date(simdi.getTime() - (g * 24 - saat) * 3600000).toISOString()
      transferler.push({ id: id(), kod: `TR-${String(transferler.length + 1).padStart(5, '0')}`, urun_id: u.id, kaynak_id: subeler[kaynak].id, hedef_id: subeler[hedef].id, adet, durum, notu, isteyen: tezgah, gonderen: ['yolda', 'teslim'].includes(durum) ? yonetici : null, teslim_alan: durum === 'teslim' ? tezgah : null, gonderim_tarihi: ['yolda', 'teslim'].includes(durum) ? t(2) : null, teslim_tarihi: durum === 'teslim' ? t(5) : null, olusturma: t(0), guncelleme: t(5) })
    }
    const L = (marka, model, ebat) => bul(marka, model, ebat) ?? binekKis[0]
    const uzak = Math.min(3, depo - 1) // depodan önceki son şube
    trn(L('Barum', 'Polaris 5', '205/55 R16'), depo, 0, 16, 'teslim', 6)
    trn(L('Continental', 'WinterContact TS 870', '195/65 R15'), depo, 1, 12, 'teslim', 4)
    trn(L('Matador', 'MP93 Nordicca', '205/55 R16'), 0, uzak, 4, 'red', 3, 'O gün satıldı')
    trn(L('Hankook', 'Winter i*cept RS3', '205/55 R16'), depo, 1, 8, 'yolda', 0.2)
    const iste = L('Barum', 'Polaris 5', '205/55 R16')
    const bs = stokOf(iste.id, subeler[1].id)
    if (bs.adet < 4) Object.assign(bs, { adet: 10, raf: 'C-04', dot: `34${yy}` })
    trn(iste, 1, uzak, 4, 'istendi', 0.1, 'Müşteri yarın 10.00’da gelecek')
    // Randevular şubelere dağılsın
    const acik = subeler.filter((s) => s.randevu)
    for (const [i, x] of randevular.entries()) x.sube_id = acik[[1, 0, 1, 2, 1, 3, 0, 4][i % 8] % acik.length].id
  } else for (const x of randevular) x.sube_id = subeler[0].id
  // Servis ekranında bugünün servis randevuları da görünsün
  if (firma.paketler.includes('servis')) randevular.filter((x) => x.tarih === bugun && x.durum === 'onaylandi').slice(0, 2).forEach((x, i) => (x.islemler = [['bakim'], ['rot']][i]))

  /* ------------------------------------------------------------ görüşmeler */
  const gorusmeler = []
  const GORUSME = [
    ['telefon', 'Aralık ayında dört aracın lastiğini yenileyecek, fiyat istedi.'],
    ['ziyaret', 'Filo sorumlusuyla görüşüldü. Araç listesini e-postayla gönderecekler.'],
    ['whatsapp', 'Kış lastiği için ebat fotoğrafı gönderdi, teklif hazırlandı.'],
    ['telefon', 'Son montajdan memnun. Yaz lastiklerini bizde bırakmak istiyor.'],
    ['eposta', 'Vade için 45 gün istediler, yöneticiye iletildi.'],
    ['not', 'Fatura her ayın 25’inde toplu kesilsin istiyor.'],
    ['ziyaret', 'Filonun lastikleri yerinde ölçüldü, rapor verildi.'],
  ]
  for (let i = 0; i < 16; i++) {
    const m = i < 9 ? kurumsal[i % kurumsal.length] : sec(bireysel)
    const [tur, metin] = GORUSME[i % GORUSME.length]
    const t = zaman(i === 0 ? 1 : tam(i, i * 3 + 2), tam(20, 560)).toISOString()
    gorusmeler.push({ id: id(), musteri_id: m.id, tur, metin, yapan: olasi(0.7) ? tezgah : yonetici, olusturma: t, guncelleme: t })
  }

  return {
    tablolar: { subeler, urunler, urun_maliyetleri, stok, stok_hareketleri, transferler, satislar, satis_maliyetleri, is_emirleri, gorusmeler },
    sayac: { satis: satislar.length, transfer: transferler.length, isEmri: is_emirleri.length, urun: 1000 + urunler.length },
  }
}
