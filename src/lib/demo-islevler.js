/* Veritabanı işlevlerinin demo karşılıkları: 0007_stok_satis.sql ve 0008_crm_servis.sql ile aynı kurallar. */

import { gunEkle, gunISO, plakaDuzelt, telefonTemizle } from './bicim'
import { ayarBirlestir, dilimler, gecmisMi } from './firma-ayar'
import { hesapla } from '../moduller/teklifler/teklif-hesap'

const YER_TUTAR = ['yeni', 'onaylandi', 'geldi']

export function demoIslevler({ db, kullanici, ekle, haber, kisit }) {
  const yeni = (t) => haber.add(t)
  const ben = () => kullanici()
  const yonetir = () => ['yonetici', 'muhasebe'].includes(ben()?.rol)
  /** Yönetici, muhasebe ve şubesi atanmamış çalışan bütün şubeleri; diğerleri kendi şubesini yönetir */
  const subeGorur = (sube) => !!ben() && (yonetir() || !ben().sube_id || ben().sube_id === sube)
  const izin = (kosul) => {
    if (!kosul) throw new Error('row-level security')
  }
  const bul = (tablo, id, hata) => {
    const k = db()[tablo]?.find((x) => x.id === id)
    if (!k) throw new Error(hata)
    return k
  }

  /** Demo gününün saati gelmemiş satışları (demo-ticari.js) */
  const gelecek = (x) => x.olusturma > new Date().toISOString()

  function hareket(urun_id, sube_id, tur, degisim, ek = {}) {
    let s = db().stok.find((x) => x.urun_id === urun_id && x.sube_id === sube_id)
    if (!s) s = ekle('stok', { urun_id, sube_id, adet: 0, raf: null, dot: null, min_adet: 0 })
    if (s.adet + degisim < 0) throw new Error('stok_yetersiz')
    s.adet += degisim
    s.guncelleme = new Date().toISOString()
    ekle('stok_hareketleri', { urun_id, sube_id, tur, adet: degisim, aciklama: null, satis_id: null, transfer_id: null, yapan: ben().id, ...ek })
    yeni('stok')
    yeni('stok_hareketleri')
    return s.adet
  }

  function satisKaydet(p) {
    izin(ben()?.rol !== 'atolye' || p.is_emri_id)
    izin(subeGorur(p.sube_id))
    if (!Array.isArray(p.kalemler) || !p.kalemler.length) throw new Error('satis_kalem')
    if (!['nakit', 'kart', 'havale', 'cari'].includes(p.odeme)) throw new Error('satis_odeme')
    if (p.odeme === 'cari' && !p.musteri_id) throw new Error('satis_cari_musteri')
    // Önce hepsi denetlenir; biri yetmezse hiçbir şey yazılmaz
    const istenen = new Map()
    for (const k of p.kalemler) if (k.urun_id) istenen.set(k.urun_id, (istenen.get(k.urun_id) ?? 0) + k.adet)
    for (const [urun, adet] of istenen) if ((db().stok.find((s) => s.urun_id === urun && s.sube_id === p.sube_id)?.adet ?? 0) < adet) throw new Error('stok_yetersiz')
    const h = hesapla(p.kalemler, true)
    const s = ekle('satislar', {
      tarih: gunISO(), sube_id: p.sube_id, musteri_id: p.musteri_id ?? null, ad: p.ad ?? null, telefon: p.telefon ?? null, plaka: p.plaka ?? null, kalemler: p.kalemler, toplam: h.toplam, net: h.net, odeme: p.odeme,
      iptal: false, iptal_nedeni: null, teklif_id: p.teklif_id ?? null, is_emri_id: p.is_emri_id ?? null, satan: ben().id,
    })
    for (const [urun, adet] of istenen) hareket(urun, p.sube_id, 'satis', -adet, { satis_id: s.id })
    const alis = new Map((db().urun_maliyetleri ?? []).map((m) => [m.urun_id, m.alis]))
    ekle('satis_maliyetleri', { satis_id: s.id, maliyet: [...istenen].reduce((t, [u, a]) => t + (alis.get(u) ?? 0) * a, 0) })
    yeni('satislar')
    yeni('satis_maliyetleri')
    return s
  }

  return {
    stok_isle({ p_urun, p_sube, p_tur, p_adet, p_aciklama }) {
      izin(subeGorur(p_sube))
      bul('urunler', p_urun, 'Ürün bulunamadı.')
      const adet = Math.round(Number(p_adet))
      if (!['giris', 'cikis', 'sayim'].includes(p_tur) || !Number.isFinite(adet) || adet < 0 || (p_tur !== 'sayim' && adet === 0)) throw new Error('stok_adet')
      const simdi = db().stok.find((x) => x.urun_id === p_urun && x.sube_id === p_sube)?.adet ?? 0
      return hareket(p_urun, p_sube, p_tur, p_tur === 'giris' ? adet : p_tur === 'cikis' ? -adet : adet - simdi, { aciklama: p_aciklama?.trim() || null })
    },
    transfer_iste({ p_urun, p_kaynak, p_hedef, p_adet, p_not }) {
      izin(subeGorur(p_hedef))
      if (p_kaynak === p_hedef) throw new Error('transfer_ayni_sube')
      const adet = Math.round(Number(p_adet))
      if (!(adet > 0)) throw new Error('stok_adet')
      if ((db().stok.find((x) => x.urun_id === p_urun && x.sube_id === p_kaynak)?.adet ?? 0) < adet) throw new Error('stok_yetersiz')
      const t = ekle('transferler', { urun_id: p_urun, kaynak_id: p_kaynak, hedef_id: p_hedef, adet, durum: 'istendi', notu: p_not?.trim() || null, isteyen: ben().id, gonderen: null, teslim_alan: null, gonderim_tarihi: null, teslim_tarihi: null })
      yeni('transferler')
      return t
    },
    transfer_ilerlet({ p_id, p_durum }) {
      const t = bul('transferler', p_id, 'Kayıt bulunamadı.')
      const gecis = { istendi: ['yolda', 'red', 'iptal'], yolda: ['teslim'] }[t.durum] ?? []
      if (!gecis.includes(p_durum)) throw new Error('transfer_durum')
      izin(subeGorur(['yolda', 'red'].includes(p_durum) ? t.kaynak_id : t.hedef_id))
      const simdi = new Date().toISOString()
      if (p_durum === 'yolda') {
        hareket(t.urun_id, t.kaynak_id, 'transfer', -t.adet, { transfer_id: t.id })
        Object.assign(t, { gonderen: ben().id, gonderim_tarihi: simdi })
      }
      if (p_durum === 'teslim') {
        hareket(t.urun_id, t.hedef_id, 'transfer', t.adet, { transfer_id: t.id })
        Object.assign(t, { teslim_alan: ben().id, teslim_tarihi: simdi })
      }
      Object.assign(t, { durum: p_durum, guncelleme: simdi })
      yeni('transferler')
      return t
    },
    satis_kaydet: ({ p }) => satisKaydet(p),
    satis_iptal({ p_id, p_neden }) {
      izin(yonetir())
      const s = bul('satislar', p_id, 'Kayıt bulunamadı.')
      if (s.iptal) throw new Error('satis_zaten_iptal')
      if ((p_neden ?? '').trim().length < 3) throw new Error('satis_iptal_neden')
      for (const k of s.kalemler) if (k.urun_id) hareket(k.urun_id, s.sube_id, 'iade', k.adet, { satis_id: s.id, aciklama: 'Satış iptali' })
      Object.assign(s, { iptal: true, iptal_nedeni: p_neden.trim(), guncelleme: new Date().toISOString() })
      yeni('satislar')
      return s
    },
    /** Gün ve şube başına satış toplamları; maliyet yalnız yönetici ve muhasebeye */
    satis_ozeti({ p_bas, p_bit }) {
      izin(!!ben())
      const maliyet = yonetir() ? new Map(db().satis_maliyetleri.map((m) => [m.satis_id, m.maliyet])) : null
      const h = new Map()
      for (const s of db().satislar) {
        if (s.iptal || gelecek(s) || s.tarih < p_bas || s.tarih > p_bit || !subeGorur(s.sube_id)) continue
        const a = `${s.tarih}|${s.sube_id}`
        const x = h.get(a) ?? h.set(a, { tarih: s.tarih, sube_id: s.sube_id, adet: 0, toplam: 0, net: 0, maliyet: maliyet ? 0 : null, odemeler: {}, gruplar: {} }).get(a)
        x.adet++
        x.toplam += s.toplam
        x.net += s.net
        if (maliyet) x.maliyet += maliyet.get(s.id) ?? 0
        x.odemeler[s.odeme] = (x.odemeler[s.odeme] ?? 0) + s.toplam
        for (const k of s.kalemler) x.gruplar[k.grup ?? 'diger'] = (x.gruplar[k.grup ?? 'diger'] ?? 0) + k.adet * k.fiyat * (1 - (k.iskonto || 0) / 100)
      }
      return [...h.values()]
    },
    is_emri_teslim({ p_id, p_odeme }) {
      const e = bul('is_emirleri', p_id, 'Kayıt bulunamadı.')
      if (['teslim', 'iptal'].includes(e.durum)) throw new Error('is_emri_kapali')
      const simdi = new Date().toISOString()
      let satis_id = null
      if (e.kalemler.length && e.toplam > 0) {
        const s = satisKaydet({ sube_id: ben().sube_id ?? db().subeler[0].id, musteri_id: e.musteri_id, ad: e.ad, telefon: e.telefon, plaka: e.plaka, odeme: p_odeme, is_emri_id: e.id, kalemler: e.kalemler.map(({ ad, adet, birim, fiyat, iskonto, kdv }) => ({ grup: 'servis', ad, adet, birim, fiyat, iskonto, kdv })) })
        satis_id = s.id
      }
      Object.assign(e, { durum: 'teslim', teslim_tarihi: simdi, satis_id, guncelleme: simdi })
      yeni('is_emirleri')
      return e
    },
    /** Müşteri başına: son 24 ayda gelinen farklı gün, son geliş, son 12 ayın alışverişi */
    musteri_ozeti() {
      izin(!!ben())
      const bugun = gunISO()
      const bas = gunEkle(bugun, -731), yil = gunEkle(bugun, -365)
      const d = db(), h = new Map()
      const al = (id) => h.get(id) ?? h.set(id, { musteri_id: id, gunler: new Set(), son: null, harcama: 0, satis: 0 }).get(id)
      const gel = (id, g) => {
        if (!id || !g || g > bugun) return
        const x = al(id)
        if (g >= bas) x.gunler.add(g)
        if (!x.son || x.son < g) x.son = g
      }
      for (const x of d.randevular ?? []) if (x.durum === 'geldi') gel(x.musteri_id, x.tarih)
      for (const x of d.aku_testleri ?? []) gel(x.musteri_id, gunISO(x.test_tarihi))
      for (const x of d.lastik_oteli ?? []) (gel(x.musteri_id, x.giris_tarihi), gel(x.musteri_id, x.teslim_tarihi))
      for (const x of d.siparisler ?? []) if (x.durum === 'teslim') gel(x.musteri_id, x.teslim_tarihi)
      for (const x of d.satislar ?? []) {
        if (x.iptal || !x.musteri_id || gelecek(x)) continue
        gel(x.musteri_id, x.tarih)
        if (x.tarih >= yil) (al(x.musteri_id).harcama += x.toplam), al(x.musteri_id).satis++
      }
      return [...h.values()].map(({ gunler, ...x }) => ({ ...x, harcama: Math.round(x.harcama * 100) / 100, ziyaret: gunler.size }))
    },
    /* ---------------------------------------------- sitenin çağırdıkları (oturum gerekmez) */
    site_icerik() {
      const f = db().firma[0], bugun = gunISO()
      const a = ayarBirlestir(f.ayarlar)
      const aralikta = (x) => (!x.baslangic || x.baslangic <= bugun) && (!x.bitis || x.bitis >= bugun)
      return {
        firma: { ad: f.ad },
        duyuru: a.duyuru.aktif && a.duyuru.metin.trim() && aralikta(a.duyuru) ? { metin: a.duyuru.metin.trim() } : null,
        calisma_saatleri: a.calisma_saatleri, ozel_gunler: a.ozel_gunler.filter((o) => o.tarih >= bugun),
        randevu: { acik: a.randevu.sitede_acik, aralik_dk: a.randevu.aralik_dk, kapasite: a.randevu.kapasite, ileri_gun: a.randevu.ileri_gun, en_erken_saat: a.randevu.en_erken_saat },
        subeler: (db().subeler ?? []).filter((s) => s.aktif && s.randevu).sort((x, y) => x.sira - y.sira).map(({ id, ad, adres, telefon }) => ({ id, ad, adres, telefon })),
        kampanyalar: (db().kampanyalar ?? []).filter((k) => k.yayinda && aralikta(k)).sort((x, y) => x.sira - y.sira).map(({ id, baslik, metin, gorsel, dugme, baglanti, bitis }) => ({ id, baslik, metin, gorsel, dugme, baglanti, bitis })),
      }
    },
    randevu_doluluk({ p_bas, p_gun = 14, p_sube }) {
      const say = new Map()
      for (const r of db().randevular ?? []) {
        if (!YER_TUTAR.includes(r.durum) || r.tarih < p_bas || r.tarih > gunEkle(p_bas, p_gun) || (p_sube && r.sube_id !== p_sube)) continue
        const a = `${r.tarih} ${r.saat}`
        say.set(a, (say.get(a) ?? 0) + 1)
      }
      return [...say].map(([a, dolu]) => ({ tarih: a.slice(0, 10), saat: a.slice(11), dolu }))
    },
    randevu_birak({ p }) {
      const a = ayarBirlestir(db().firma[0].ayarlar)
      if (p.kvkk !== true) throw new Error('kvkk onayı gerekli')
      if (!a.randevu.sitede_acik) throw new Error('randevu kapalı')
      const telefon = telefonTemizle(p.telefon)
      if (!telefon) throw new Error('telefon geçersiz')
      const subeler = (db().subeler ?? []).filter((s) => s.aktif && s.randevu)
      const sube = subeler.length === 1 ? subeler[0] : subeler.find((s) => s.id === p.sube_id)
      if (subeler.length && !sube) throw new Error('randevu_sube')
      if (!dilimler(a, p.tarih).includes(p.saat) || gecmisMi(p.tarih, p.saat)) throw new Error('saat çalışma saatleri dışında')
      const dolu = db().randevular.filter((r) => r.tarih === p.tarih && r.saat === p.saat && YER_TUTAR.includes(r.durum) && (!sube || r.sube_id === sube.id || (subeler.length === 1 && !r.sube_id))).length
      if (dolu >= a.randevu.kapasite) throw new Error('saat dolu')
      const k = { kaynak: 'web', tarih: p.tarih, saat: p.saat, islemler: p.islemler, ad: String(p.ad ?? '').trim(), telefon, plaka: plakaDuzelt(p.plaka), sube_id: sube?.id ?? null, musteri_id: null, arac_id: null, musteri_notu: p.not?.trim() || null, ic_not: null, durum: 'yeni', atanan: null }
      kisit('randevular', k)
      yeni('randevular')
      return ekle('randevular', k).kod
    },
  }
}
