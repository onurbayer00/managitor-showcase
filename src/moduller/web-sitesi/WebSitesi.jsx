/* ==========================================================================
   Web sitesi yönetimi: duyuru bandı, çalışma saatleri, özel günler, randevu
   ayarları, kampanyalar ve fiyat listesi. Site bu içerikleri firmanın
   veritabanındaki site_icerik() fonksiyonundan okur (yalnız yayındakiler).
   ========================================================================== */

import { useEffect, useMemo, useState } from 'react'
import { useListe, useOturum } from '../../lib/oturum'
import { Bag, git, useRota, yerelli } from '../../lib/rota'
import { GUNLER, gunEkle, gunISO, gunUzun, hataMetni, tarih, tarihKisa } from '../../lib/bicim'
import { ayarBirlestir, gunSaatleri, useFirmaAyar } from '../../lib/firma-ayar'
import { Alan, Cipler, Dugme, HataKutusu, Kart, Rozet, SayfaBaslik, Yukleniyor, bildir } from '../../ui/parcalar'
import Ikon from '../../ui/Ikon'
import Kampanyalar from './Kampanyalar'
import Fiyatlar from './Fiyatlar'

const SEKMELER = [
  ['genel', 'Duyuru ve saatler'],
  ['kampanyalar', 'Kampanyalar'],
  ['fiyatlar', 'Fiyat listesi'],
  ['randevu', 'Randevu sayfası'],
]
const sekmeler = (firma) => SEKMELER.filter(([k]) => k !== 'randevu' || firma.paketler.includes('cekirdek'))

export default function WebSitesi() {
  const { firma } = useOturum()
  const { sorgu } = useRota()
  const [sekme, setSekme] = useState(sekmeler(firma).some(([k]) => k === sorgu.get('s')) ? sorgu.get('s') : 'genel')
  const sec = (s) => {
    setSekme(s)
    git(`/web-sitesi?s=${s}`, { degistir: true })
  }
  return (
    <>
      <SayfaBaslik
        baslik="Web sitesi"
        alt={firma.site?.replace(/^https?:\/\//, '')}
        sag={firma.site && <Dugme as="a" href={firma.site} target="_blank" rel="noopener noreferrer" ikon="dis">Siteyi aç</Dugme>}
      />
      {!firma.siteBagli && (
        <p className="mb-5 flex items-start gap-2.5 rounded-lg border border-cizgi-2 bg-yuzey px-3.5 py-3 text-[13px] text-yazi-2">
          <Ikon ad="bag" className="mt-0.5 size-4 shrink-0 text-soluk" />
          <span>
            <span className="font-medium text-yazi">Site bağlantısı henüz kurulmadı.</span> Buradaki içerikler hazırlanır ve saklanır; site bağlandığında yayındakiler sitede görünür, sonraki her değişiklik kaydedildiği anda siteye yansır.
          </span>
        </p>
      )}
      <div className="mb-5">
        <Cipler secenekler={sekmeler(firma).map(([id, ad]) => ({ id, ad }))} deger={sekme} onSec={sec} etiket="Bölüm" />
      </div>
      {sekme === 'genel' && <Genel />}
      {sekme === 'kampanyalar' && <Kampanyalar />}
      {sekme === 'fiyatlar' && <Fiyatlar />}
      {sekme === 'randevu' && <RandevuSayfasi />}
    </>
  )
}

/* ------------------------------------------------------------------ Randevu sayfası */

function RandevuSayfasi() {
  const { firma, demo } = useOturum()
  const { ayar, yukleniyor } = useFirmaAyar()
  const gelen = useListe('randevular', { esit: { kaynak: 'web' }, sirala: ['olusturma', false], limit: 1000 })
  const adres = `https://${firma.alanAdi}/randevu-al`
  const acik = ayar.randevu.sitede_acik
  const ay = (gelen.veri ?? []).filter((r) => gunISO(r.olusturma) >= gunEkle(gunISO(), -30))
  const bekleyen = (gelen.veri ?? []).filter((r) => r.durum === 'yeni').length
  const kopyala = () => navigator.clipboard.writeText(adres).then(() => bildir('Adres kopyalandı'), () => bildir('Kopyalanamadı; adresi elle seçin.', { ton: 'kotu' }))
  if (yukleniyor || gelen.yukleniyor) return <Kart govde=""><Yukleniyor /></Kart>
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <Kart baslik="Randevu sayfanız" sag={<Rozet ton={acik ? 'iyi' : 'cizgi'}>{acik ? 'Açık' : 'Kapalı'}</Rozet>}>
          <p className="text-[14px] text-yazi-2">Müşteri bu sayfada şube, gün ve saat seçer. Talep aynı anda Randevular’a düşer; siz onaylarsınız.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 basis-64 truncate rounded-lg border border-cizgi bg-zemin px-3.5 py-2.5 font-sans text-[14px]">{adres.replace('https://', '')}</code>
            <Dugme onClick={kopyala}>Kopyala</Dugme>
            <Dugme as="a" tur="ana" ikon="dis" href={yerelli('/randevu-al')} target="_blank" rel="noopener">Sayfayı aç</Dugme>
          </div>
          {demo && <p className="mt-3 text-[12.5px] text-soluk">Demo: adres, program kurulunca çalışır. “Sayfayı aç” demo sayfasını gösterir.</p>}
        </Kart>
        <Kart baslik="Sitenize bağlama">
          <ol className="list-decimal space-y-2 pl-5 text-[14px] leading-relaxed text-yazi-2">
            <li>Adresi kopyalayın.</li>
            <li>Sitenizdeki “Randevu al” düğmesinin bağlantısını bu adres yapın; sitenizi yapan kişi bunu birkaç dakikada ekler.</li>
            <li>Aynı adresi Google işletme kaydınıza ve WhatsApp karşılama mesajınıza da koyabilirsiniz.</li>
          </ol>
        </Kart>
      </div>
      <Kart baslik="Siteden gelen randevular" sag={<Bag to="/randevular?f=onay" className="text-[12.5px] text-soluk hover:text-yazi">Onay bekleyenler →</Bag>}>
        <dl className="grid grid-cols-2 gap-4">
          <div><dt className="text-[12.5px] text-soluk">Son 30 gün</dt><dd className="tnum mt-1 font-display text-[26px] font-medium">{ay.length}</dd></div>
          <div><dt className="text-[12.5px] text-soluk">Onay bekleyen</dt><dd className="tnum mt-1 font-display text-[26px] font-medium">{bekleyen}</dd></div>
        </dl>
        <p className="mt-4 border-t border-cizgi pt-4 text-[13px] text-soluk">Saatler “Duyuru ve saatler” bölümünden gelir: {ayar.randevu.aralik_dk} dakikada bir, saat başına {ayar.randevu.kapasite} araç{firma.paketler.includes('stok') && ' (her şube için ayrı)'}.</p>
      </Kart>
    </div>
  )
}

/* ------------------------------------------------------------------ Genel */

// Tarihi her yıl aynı olan resmî tatiller. Bayramlar her yıl değiştiği için elle eklenir.
const SABIT_TATILLER = [
  ['01-01', 'Yılbaşı'],
  ['04-23', 'Ulusal Egemenlik ve Çocuk Bayramı'],
  ['05-01', 'Emek ve Dayanışma Günü'],
  ['05-19', 'Atatürk’ü Anma, Gençlik ve Spor Bayramı'],
  ['07-15', 'Demokrasi ve Millî Birlik Günü'],
  ['08-30', 'Zafer Bayramı'],
  ['10-29', 'Cumhuriyet Bayramı'],
]

function Genel() {
  const { firma } = useOturum()
  const { ayar, yukleniyor, hata, kaydet } = useFirmaAyar()
  const [f, setF] = useState(null)
  const [bekle, setBekle] = useState(false)
  const kaynak = JSON.stringify(ayar)
  useEffect(() => {
    if (!yukleniyor) setF(ayarBirlestir(JSON.parse(kaynak)))
  }, [kaynak, yukleniyor])

  if (hata) return <HataKutusu metin={hata} />
  if (yukleniyor || !f) return <Kart govde=""><Yukleniyor /></Kart>

  const degisti = JSON.stringify(f) !== kaynak
  const saatHatasi = Object.values(f.calisma_saatleri).some((s) => s && !(s[0] && s[1] && s[0] < s[1]))
  const ozelHatasi = f.ozel_gunler.some((o) => !o.tarih || !o.ad?.trim() || (!o.kapali && !(o.acilis && o.kapanis && o.acilis < o.kapanis)))
  const duyuruHatasi = f.duyuru.aktif && (!f.duyuru.metin.trim() || (f.duyuru.baslangic && f.duyuru.bitis && f.duyuru.bitis < f.duyuru.baslangic))
  const gecerli = !saatHatasi && !ozelHatasi && !duyuruHatasi
  const randevuVar = firma.paketler.includes('cekirdek')

  const ayarla = (bolum, deger) => setF((x) => ({ ...x, [bolum]: typeof deger === 'function' ? deger(x[bolum]) : deger }))
  const kaydetTikla = async () => {
    setBekle(true)
    try {
      const temiz = { ...f, ozel_gunler: [...f.ozel_gunler].sort((a, b) => (a.tarih < b.tarih ? -1 : 1)).map((o) => ({ ...o, ad: o.ad.trim() })), duyuru: { ...f.duyuru, metin: f.duyuru.metin.trim() } }
      await kaydet(temiz)
      bildir('Web sitesi ayarları kaydedildi')
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    } finally {
      setBekle(false)
    }
  }

  return (
    <div className="space-y-5 pb-20">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <DuyuruKarti d={f.duyuru} ayarla={(d) => ayarla('duyuru', d)} hata={duyuruHatasi} />
          <SaatlerKarti s={f.calisma_saatleri} ayarla={(s) => ayarla('calisma_saatleri', s)} />
          <OzelGunlerKarti liste={f.ozel_gunler} ayarla={(l) => ayarla('ozel_gunler', l)} />
          {randevuVar && <RandevuKarti r={f.randevu} ayarla={(r) => ayarla('randevu', r)} />}
        </div>
        <div className="xl:sticky xl:top-6 xl:self-start">
          <Onizleme ayar={f} />
        </div>
      </div>

      {degisti && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-cizgi bg-yuzey/95 backdrop-blur-sm lg:left-[240px]">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-end gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <span className="mr-auto text-[13.5px]">{gecerli ? 'Kaydedilmemiş değişiklikler var.' : <span className="text-kotu">Eksik ya da hatalı alanları düzeltin.</span>}</span>
            <Dugme tur="sade" onClick={() => setF(ayarBirlestir(JSON.parse(kaynak)))}>Vazgeç</Dugme>
            <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydetTikla}>Kaydet</Dugme>
          </div>
        </div>
      )}
    </div>
  )
}

function DuyuruKarti({ d, ayarla, hata }) {
  const deg = (k) => (e) => ayarla({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  return (
    <Kart baslik="Duyuru bandı" sag={<span className="text-[12.5px] text-soluk">Sitenin en üstünde tek satır</span>}>
      <div className="space-y-4">
        <label className="flex items-center gap-3 text-[14px]">
          <input type="checkbox" checked={d.aktif} onChange={deg('aktif')} className="size-4 accent-yazi" />
          Sitede göster
        </label>
        <Alan etiket="Metin" ipucu={`${d.metin.length}/140 · Kısa ve bilgi veren bir cümle: tatil, saat değişikliği, yoğunluk.`} hata={d.aktif && !d.metin.trim() ? 'Duyuru metni boş olamaz.' : null}>
          <input className="girdi" maxLength={140} value={d.metin} onChange={deg('metin')} placeholder="Ör. 31 Aralık’ta 13.00’e kadar açığız." />
        </Alan>
        <div className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Başlangıç" ipucu="Boşsa hemen">
            <input type="date" className="girdi" value={d.baslangic ?? ''} onChange={deg('baslangic')} />
          </Alan>
          <Alan etiket="Bitiş" ipucu="Boşsa siz kapatana kadar" hata={hata && d.metin.trim() ? 'Bitiş başlangıçtan önce olamaz.' : null}>
            <input type="date" className="girdi" value={d.bitis ?? ''} onChange={deg('bitis')} />
          </Alan>
        </div>
      </div>
    </Kart>
  )
}

function SaatlerKarti({ s, ayarla }) {
  const deg = (g, i, v) => ayarla({ ...s, [g]: s[g].map((x, j) => (j === i ? v : x)) })
  return (
    <Kart baslik="Çalışma saatleri" sag={<span className="text-[12.5px] text-soluk">Sitede ve randevu saatlerinde kullanılır</span>} govde="">
      <ul className="divide-y divide-cizgi">
        {[1, 2, 3, 4, 5, 6, 7].map((g) => {
          const acik = !!s[g]
          const hatali = acik && !(s[g][0] && s[g][1] && s[g][0] < s[g][1])
          return (
            <li key={g} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2.5">
              <span className="w-24 text-[14px]">{GUNLER[g]}</span>
              <label className="flex items-center gap-2 text-[13.5px]">
                <input type="checkbox" checked={acik} onChange={(e) => ayarla({ ...s, [g]: e.target.checked ? ['08:30', '18:30'] : null })} className="size-4 accent-yazi" />
                Açık
              </label>
              {acik ? (
                <span className="flex items-center gap-2">
                  <input type="time" step={900} className="girdi h-9 w-[7.5rem] tnum" value={s[g][0]} onChange={(e) => deg(g, 0, e.target.value)} aria-label={`${GUNLER[g]} açılış`} />
                  <span className="text-soluk">–</span>
                  <input type="time" step={900} className="girdi h-9 w-[7.5rem] tnum" value={s[g][1]} onChange={(e) => deg(g, 1, e.target.value)} aria-label={`${GUNLER[g]} kapanış`} />
                  {hatali && <span className="text-[12.5px] text-kotu">Kapanış açılıştan sonra olmalı</span>}
                </span>
              ) : (
                <span className="text-[13.5px] text-soluk">Kapalı</span>
              )}
            </li>
          )
        })}
      </ul>
    </Kart>
  )
}

function OzelGunlerKarti({ liste, ayarla }) {
  const bugun = gunISO()
  const [yeni, setYeni] = useState({ tarih: '', ad: '', kapali: true, acilis: '08:30', kapanis: '13:00' })
  const [eskiler, setEskiler] = useState(false)
  const sirali = [...liste].map((o, i) => ({ ...o, i })).sort((a, b) => (a.tarih < b.tarih ? -1 : 1))
  const gelecek = sirali.filter((o) => o.tarih >= bugun)
  const gecmis = sirali.filter((o) => o.tarih < bugun)
  const deg = (i, alan, v) => ayarla(liste.map((o, j) => (j === i ? { ...o, [alan]: v } : o)))
  const ekleGecerli = yeni.tarih && yeni.ad.trim() && !liste.some((o) => o.tarih === yeni.tarih) && (yeni.kapali || yeni.acilis < yeni.kapanis)
  const sabitleriEkle = () => {
    const eklenecek = SABIT_TATILLER.map(([ag, ad]) => {
      const y = +bugun.slice(0, 4)
      const t = `${y}-${ag}` >= bugun ? `${y}-${ag}` : `${y + 1}-${ag}`
      return { tarih: t, ad, kapali: true }
    }).filter((o) => !liste.some((x) => x.tarih === o.tarih))
    if (!eklenecek.length) return bildir('Sabit resmî tatillerin hepsi zaten listede')
    ayarla([...liste, ...eklenecek])
    bildir(`${eklenecek.length} resmî tatil eklendi; kaydetmeyi unutmayın`)
  }
  // Düz fonksiyon (bileşen değil): her çizimde yeniden oluşup girdinin odağını kaçırmasın
  const satir = (o) => (
    <li key={o.tarih + o.i} className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2.5 ${o.tarih < bugun ? 'opacity-60' : ''}`}>
      <span className="w-40 text-[13.5px]">
        <span className="block">{tarih(o.tarih)}</span>
        <span className="block text-[12px] text-soluk">{gunUzun(o.tarih).split(' ').at(-1)}</span>
      </span>
      <input className="girdi h-9 min-w-0 flex-1 basis-40" value={o.ad} onChange={(e) => deg(o.i, 'ad', e.target.value)} aria-label={`${tarih(o.tarih)} açıklaması`} />
      <select className="girdi h-9 w-32 text-[13px]" value={o.kapali ? 'kapali' : 'kisa'} onChange={(e) => deg(o.i, 'kapali', e.target.value === 'kapali')} aria-label={`${tarih(o.tarih)} durumu`}>
        <option value="kapali">Kapalı</option>
        <option value="kisa">Kısa gün</option>
      </select>
      {!o.kapali && (
        <span className="flex items-center gap-1.5">
          <input type="time" step={900} className="girdi h-9 w-[7rem] tnum" value={o.acilis ?? ''} onChange={(e) => deg(o.i, 'acilis', e.target.value)} aria-label="Açılış" />
          <span className="text-soluk">–</span>
          <input type="time" step={900} className="girdi h-9 w-[7rem] tnum" value={o.kapanis ?? ''} onChange={(e) => deg(o.i, 'kapanis', e.target.value)} aria-label="Kapanış" />
        </span>
      )}
      <button type="button" onClick={() => ayarla(liste.filter((_, j) => j !== o.i))} className="grid size-9 place-items-center rounded-lg text-soluk hover:bg-yuzey-2 hover:text-kotu" aria-label={`${tarih(o.tarih)} sil`}>
        <Ikon ad="cop" />
      </button>
    </li>
  )

  return (
    <Kart baslik="Tatiller ve kısa günler" sag={<Dugme boyut="kucuk" onClick={sabitleriEkle}>Sabit resmî tatilleri ekle</Dugme>} govde="">
      {gelecek.length ? (
        <ul className="divide-y divide-cizgi">{gelecek.map(satir)}</ul>
      ) : (
        <p className="px-5 py-4 text-[13.5px] text-soluk">Yaklaşan tatil ya da kısa gün yok.</p>
      )}
      {gecmis.length > 0 && (
        <div className="border-t border-cizgi px-5 py-2">
          <button type="button" className="text-[12.5px] text-soluk underline underline-offset-4 hover:text-yazi" onClick={() => setEskiler((x) => !x)}>
            {eskiler ? 'Geçmiş günleri gizle' : `Geçmiş ${gecmis.length} günü göster`}
          </button>
        </div>
      )}
      {eskiler && <ul className="divide-y divide-cizgi border-t border-cizgi">{gecmis.map(satir)}</ul>}
      <div className="flex flex-wrap items-end gap-3 border-t border-cizgi bg-zemin px-5 py-4">
        <Alan etiket="Tarih" className="w-40">
          <input type="date" className="girdi h-9" min={bugun} value={yeni.tarih} onChange={(e) => setYeni((x) => ({ ...x, tarih: e.target.value }))} />
        </Alan>
        <Alan etiket="Açıklama" className="min-w-0 flex-1 basis-44">
          <input className="girdi h-9" value={yeni.ad} onChange={(e) => setYeni((x) => ({ ...x, ad: e.target.value }))} placeholder="Ör. Ramazan Bayramı" />
        </Alan>
        <Alan etiket="Durum" className="w-32">
          <select className="girdi h-9 text-[13px]" value={yeni.kapali ? 'kapali' : 'kisa'} onChange={(e) => setYeni((x) => ({ ...x, kapali: e.target.value === 'kapali' }))}>
            <option value="kapali">Kapalı</option>
            <option value="kisa">Kısa gün</option>
          </select>
        </Alan>
        {!yeni.kapali && (
          <span className="flex items-center gap-1.5 pb-0.5">
            <input type="time" step={900} className="girdi h-9 w-[7rem] tnum" value={yeni.acilis} onChange={(e) => setYeni((x) => ({ ...x, acilis: e.target.value }))} aria-label="Yeni gün açılış" />
            <span className="text-soluk">–</span>
            <input type="time" step={900} className="girdi h-9 w-[7rem] tnum" value={yeni.kapanis} onChange={(e) => setYeni((x) => ({ ...x, kapanis: e.target.value }))} aria-label="Yeni gün kapanış" />
          </span>
        )}
        <Dugme
          ikon="arti"
          disabled={!ekleGecerli}
          className="h-9"
          onClick={() => {
            ayarla([...liste, yeni.kapali ? { tarih: yeni.tarih, ad: yeni.ad.trim(), kapali: true } : { ...yeni, ad: yeni.ad.trim() }])
            setYeni((x) => ({ ...x, tarih: '', ad: '' }))
          }}
        >
          Ekle
        </Dugme>
      </div>
      <p className="border-t border-cizgi px-5 py-3 text-[12.5px] text-soluk">Ramazan ve Kurban Bayramı tarihleri her yıl değiştiği için elle eklenir. Kapalı günlerde siteden randevu alınamaz.</p>
    </Kart>
  )
}

function RandevuKarti({ r, ayarla }) {
  const deg = (k, sayi) => (e) => ayarla({ ...r, [k]: e.target.type === 'checkbox' ? e.target.checked : sayi ? Number(e.target.value) : e.target.value })
  return (
    <Kart baslik="Siteden randevu">
      <div className="space-y-4">
        <label className="flex items-center gap-3 text-[14px]">
          <input type="checkbox" checked={r.sitede_acik} onChange={deg('sitede_acik')} className="size-4 accent-yazi" />
          Siteden randevu alınabilsin
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Randevu aralığı">
            <select className="girdi" value={r.aralik_dk} onChange={deg('aralik_dk', true)}>
              {[15, 20, 30, 45, 60].map((d) => <option key={d} value={d}>{d} dakikada bir</option>)}
            </select>
          </Alan>
          <Alan etiket="Aynı saatte en fazla" ipucu="Aynı anda bakılabilen araç sayısı">
            <select className="girdi" value={r.kapasite} onChange={deg('kapasite', true)}>
              {[1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{d} araç</option>)}
            </select>
          </Alan>
          <Alan etiket="En erken" ipucu="Şu andan itibaren">
            <select className="girdi" value={r.en_erken_saat} onChange={deg('en_erken_saat', true)}>
              {[0, 1, 2, 4, 24, 48].map((d) => <option key={d} value={d}>{d === 0 ? 'Hemen' : d < 24 ? `${d} saat sonra` : `${d / 24} gün sonra`}</option>)}
            </select>
          </Alan>
          <Alan etiket="En geç" ipucu="Bugünden itibaren">
            <select className="girdi" value={r.ileri_gun} onChange={deg('ileri_gun', true)}>
              {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} gün sonrasına kadar</option>)}
            </select>
          </Alan>
        </div>
        <p className="text-[12.5px] text-soluk">Siteden gelen randevu “Onay bekliyor” olarak düşer; tezgâh arayıp onaylar.</p>
      </div>
    </Kart>
  )
}

/* Sitede nasıl görünür: duyuru bandı, bugünkü durum, haftalık saatler, yaklaşan özel günler */
function Onizleme({ ayar }) {
  const bugun = gunISO()
  const b = gunSaatleri(ayar, bugun)
  const d = ayar.duyuru
  const duyuruGorunur = d.aktif && d.metin.trim() && (!d.baslangic || d.baslangic <= bugun) && (!d.bitis || d.bitis >= bugun)
  const yaklasan = useMemo(() => ayar.ozel_gunler.filter((o) => o.tarih >= bugun && o.tarih <= gunEkle(bugun, 60)).sort((x, y) => (x.tarih < y.tarih ? -1 : 1)), [ayar.ozel_gunler, bugun])
  return (
    <Kart baslik="Sitede nasıl görünür" sag={<Rozet ton="cizgi" nokta={false}>Önizleme</Rozet>} govde="">
      <div className="overflow-hidden rounded-b-xl">
        {duyuruGorunur ? (
          <p className="bg-yazi px-5 py-2.5 text-center text-[13px] text-white">{d.metin}</p>
        ) : (
          <p className="border-b border-dashed border-cizgi-2 px-5 py-2.5 text-center text-[12.5px] text-silik">
            {d.aktif && d.metin.trim() ? (d.baslangic > bugun ? `Duyuru ${tarihKisa(d.baslangic)} tarihinde görünecek` : 'Duyurunun süresi doldu') : 'Duyuru bandı kapalı'}
          </p>
        )}
        <div className="space-y-5 p-5">
          <p className="text-[15px]">
            <span className="font-medium">Bugün </span>
            {b.acik ? <>açık · <span className="tnum">{b.acilis}–{b.kapanis}</span></> : 'kapalı'}
            {b.ozel && <span className="text-soluk"> · {b.ozel.ad}</span>}
          </p>
          <table className="w-full text-[13.5px]">
            <tbody className="divide-y divide-cizgi">
              {[1, 2, 3, 4, 5, 6, 7].map((g) => (
                <tr key={g}>
                  <td className="py-1.5 text-yazi-2">{GUNLER[g]}</td>
                  <td className="tnum py-1.5 text-right tnum">{ayar.calisma_saatleri[g] ? `${ayar.calisma_saatleri[g][0]}–${ayar.calisma_saatleri[g][1]}` : <span className="font-sans text-soluk">Kapalı</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {yaklasan.length > 0 && (
            <div>
              <p className="mb-1.5 text-[12.5px] font-medium text-soluk">Yaklaşan özel günler</p>
              <ul className="space-y-1 text-[13.5px]">
                {yaklasan.map((o) => (
                  <li key={o.tarih} className="flex justify-between gap-3">
                    <span>{tarihKisa(o.tarih)} · {o.ad}</span>
                    <span className="tnum text-soluk">{o.kapali ? 'Kapalı' : `${o.acilis}–${o.kapanis}`}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </Kart>
  )
}
