/* Müşterinin internetten randevu aldığı sayfa. Oturum gerekmez; firmanın sitesindeki "Randevu al" düğmesi buraya bağlanır.
   Duyuru, saatler ve kampanyalar Web sitesi bölümünden gelir; talep Randevular'a "Onay bekliyor" olarak düşer. */

import { useEffect, useMemo, useState } from 'react'
import { useOturum, useIslev } from '../lib/oturum'
import { gunEkle, gunISO, gunUzun, hataMetni, isoGun, plakaDuzelt, tarih, telefonTemizle } from '../lib/bicim'
import { ayarBirlestir, dilimler, gunSaatleri } from '../lib/firma-ayar'
import { ISLEMLER } from '../moduller/randevular/randevu-kurallar'
import { Alan, Dugme, HataKutusu, Yukleniyor } from '../ui/parcalar'
import Ikon from '../ui/Ikon'

const KISA = { 1: 'Pzt', 2: 'Sal', 3: 'Çar', 4: 'Per', 5: 'Cum', 6: 'Cmt', 7: 'Paz' }
const simdikiSaat = () => new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(new Date())
const dakika = (s) => +s.slice(0, 2) * 60 + +s.slice(3, 5)

export default function RandevuAl() {
  const { firma } = useOturum()
  const i = useIslev('site_icerik', {}, ['firma', 'kampanyalar', 'subeler'])
  return (
    <div className="min-h-dvh bg-zemin">
      {i.veri?.duyuru && <p className="bg-yazi px-4 py-2.5 text-center text-[13.5px] text-white">{i.veri.duyuru.metin}</p>}
      <header className="border-b border-cizgi bg-yuzey">
        <div className="mx-auto flex max-w-[860px] items-center justify-between gap-4 px-5 py-4">
          <p className="font-display text-[19px] font-semibold tracking-[-0.02em]">{firma.ad}</p>
          <a href={`tel:${firma.telefon.replace(/\D/g, '')}`} className="tnum flex items-center gap-2 text-[13.5px] font-medium"><Ikon ad="telefon" className="size-4" />{firma.telefon}</a>
        </div>
      </header>
      <main className="mx-auto max-w-[860px] space-y-8 px-5 py-8">
        {i.hata ? <HataKutusu metin={i.hata} /> : i.yukleniyor || !i.veri ? <Yukleniyor /> : i.veri.randevu.acik ? <Form icerik={i.veri} /> : (
          <div className="rounded-xl border border-cizgi bg-yuzey p-6"><h1 className="font-display text-[22px] font-semibold">Randevu</h1><p className="mt-2 text-[14.5px] text-yazi-2">İnternetten randevu şu an kapalı. Randevu için {firma.telefon} numarasını arayabilirsiniz.</p></div>
        )}
        {i.veri?.kampanyalar.length > 0 && (
          <section>
            <h2 className="mb-3 font-display text-[18px] font-semibold">Kampanyalar</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {i.veri.kampanyalar.map((k) => (
                <li key={k.id} className="overflow-hidden rounded-xl border border-cizgi bg-yuzey">
                  {k.gorsel && <img src={k.gorsel} alt="" className="aspect-[16/9] w-full object-cover" />}
                  <div className="p-4">
                    <p className="font-medium">{k.baslik}</p>
                    {k.metin && <p className="mt-1 text-[13.5px] leading-relaxed text-yazi-2">{k.metin}</p>}
                    {k.bitis && <p className="mt-2 text-[12.5px] text-soluk">{tarih(k.bitis)} tarihine kadar</p>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}

function Form({ icerik }) {
  const { veri, firma } = useOturum()
  const bugun = gunISO()
  const ayar = useMemo(() => ayarBirlestir({ calisma_saatleri: icerik.calisma_saatleri, ozel_gunler: icerik.ozel_gunler, randevu: icerik.randevu }), [icerik])
  const { subeler = [], randevu } = icerik
  const [f, setF] = useState({ sube: subeler.length === 1 ? subeler[0].id : '', islemler: [], tarih: '', saat: '', ad: '', telefon: '', plaka: '', not: '', kvkk: false })
  const [dolu, setDolu] = useState(null)
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const [bitti, setBitti] = useState(null)
  const [denendi, setDenendi] = useState(false)
  const [sayfa, setSayfa] = useState(0)
  const gunler = useMemo(() => Array.from({ length: randevu.ileri_gun + 1 }, (_, n) => gunEkle(bugun, n)).filter((g) => gunSaatleri(ayar, g).acik), [ayar, bugun, randevu.ileri_gun])
  const gorunen = gunler.slice(sayfa * 7, sayfa * 7 + 7)
  const subeGerek = subeler.length > 1

  // Doluluk seçilen şubeye göre sorulur; kimin randevusu olduğu bu sayfaya hiç gelmez
  useEffect(() => {
    if (subeGerek && !f.sube) return
    let iptal = false
    veri.cagir('randevu_doluluk', { p_bas: bugun, p_gun: randevu.ileri_gun, ...(f.sube ? { p_sube: f.sube } : {}) })
      .then((l) => !iptal && setDolu(new Map((l ?? []).map((x) => [`${x.tarih} ${x.saat}`, x.dolu]))))
      .catch((e) => !iptal && setHata(hataMetni(e)))
    return () => {
      iptal = true
    }
  }, [veri, f.sube, subeGerek, bugun, randevu.ileri_gun, bitti])

  const saatler = f.tarih ? dilimler(ayar, f.tarih) : []
  const uygun = (t, s) => (dolu?.get(`${t} ${s}`) ?? 0) < randevu.kapasite && (t > bugun || dakika(s) >= dakika(simdikiSaat()) + randevu.en_erken_saat * 60)
  const telefon = telefonTemizle(f.telefon)
  const eksik = [subeGerek && !f.sube && 'şube', !f.islemler.length && 'işlem', !(f.tarih && f.saat) && 'gün ve saat', f.ad.trim().length < 3 && 'ad soyad', !telefon && 'telefon', !f.kvkk && 'onay kutusu'].filter(Boolean)
  const d = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const sube = subeler.find((s) => s.id === f.sube)
  const cip = (on) => `rounded-lg border px-3.5 text-[14px] transition-colors ${on ? 'border-yazi bg-yazi font-medium text-white' : 'border-cizgi-2 bg-yuzey hover:border-yazi'}`

  const gonder = async (e) => {
    e.preventDefault()
    setHata(null)
    setDenendi(true)
    if (eksik.length) return
    setBekle(true)
    setHata(null)
    try {
      const kod = await veri.cagir('randevu_birak', { p: { tarih: f.tarih, saat: f.saat, islemler: f.islemler, ad: f.ad.trim(), telefon, plaka: plakaDuzelt(f.plaka) || null, not: f.not.trim() || null, kvkk: true, ...(f.sube ? { sube_id: f.sube } : {}) } })
      setBitti({ kod, sube, tarih: f.tarih, saat: f.saat })
      window.scrollTo(0, 0)
    } catch (err) {
      setHata(hataMetni(err))
      setF((x) => ({ ...x, saat: '' }))
    } finally {
      setBekle(false)
    }
  }

  if (bitti)
    return (
      <div className="rounded-xl border border-cizgi bg-yuzey p-6 sm:p-8" role="status">
        <h1 className="font-display text-[24px] font-semibold tracking-[-0.02em]">Randevu talebiniz alındı</h1>
        <p className="mt-3 text-[16px]">{gunUzun(bitti.tarih)}, saat <span className="tnum font-medium">{bitti.saat}</span>{bitti.sube && <> · {bitti.sube.ad}</>}</p>
        {bitti.sube && <p className="mt-1 text-[14px] text-soluk">{bitti.sube.adres}</p>}
        <p className="mt-4 text-[14.5px] text-yazi-2">Talep numaranız <span className="tnum font-medium text-yazi">{bitti.kod}</span>. Sizi arayıp saati kesinleştireceğiz.</p>
        <Dugme className="mt-6" onClick={() => (setBitti(null), setDenendi(false), setF((x) => ({ ...x, tarih: '', saat: '', islemler: [], not: '' })))}>Yeni randevu al</Dugme>
      </div>
    )

  return (
    <form onSubmit={gonder} className="space-y-7 rounded-xl border border-cizgi bg-yuzey p-5 sm:p-8" noValidate>
      <div>
        <h1 className="font-display text-[24px] font-semibold tracking-[-0.02em]">Randevu al</h1>
        <p className="mt-1.5 text-[14.5px] text-yazi-2">Gün ve saat seçin; sizi arayıp kesinleştirelim.</p>
      </div>
      {subeGerek && (
        <fieldset>
          <legend className="mb-2 text-[14px] font-medium">Hangi şube?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {subeler.map((s) => (
              <button key={s.id} type="button" aria-pressed={f.sube === s.id} onClick={() => (setDolu(null), setF((x) => ({ ...x, sube: s.id, saat: '' })))} className={`rounded-lg border px-4 py-3 text-left transition-colors ${f.sube === s.id ? 'border-yazi ring-1 ring-yazi' : 'border-cizgi-2 hover:border-yazi'}`}>
                <span className="block font-medium">{s.ad}</span>
                <span className="block text-[12.5px] text-soluk">{s.adres}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend className="mb-2 text-[14px] font-medium">Ne yapılacak?</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(ISLEMLER).filter(([k]) => !firma.urunTurleri || k !== 'jant' || firma.urunTurleri.includes('jant')).map(([k, ad]) => {
            const on = f.islemler.includes(k)
            return <button key={k} type="button" aria-pressed={on} onClick={() => setF((x) => ({ ...x, islemler: on ? x.islemler.filter((y) => y !== k) : [...x.islemler, k] }))} className={`h-10 ${cip(on)}`}>{ad}</button>
          })}
        </div>
      </fieldset>
      <fieldset disabled={subeGerek && !f.sube} className="disabled:opacity-50">
        <legend className="mb-2 text-[14px] font-medium">Gün ve saat</legend>
        <div className="flex items-stretch gap-1.5">
          <button type="button" disabled={!sayfa} onClick={() => setSayfa((x) => x - 1)} className="grid w-9 shrink-0 place-items-center rounded-lg border border-cizgi-2 disabled:opacity-30" aria-label="Önceki günler"><Ikon ad="sol" /></button>
          <div className="grid flex-1 grid-cols-4 gap-1.5 sm:grid-cols-7">
            {gorunen.map((t) => (
              <button key={t} type="button" aria-pressed={f.tarih === t} aria-label={gunUzun(t)} onClick={() => setF((x) => ({ ...x, tarih: t, saat: '' }))} className={`flex flex-col items-center py-2 ${cip(f.tarih === t).replace('px-3.5', 'px-1')}`}>
                <span className="text-[12px] opacity-70">{t === bugun ? 'Bugün' : KISA[isoGun(t)]}</span>
                <span className="tnum text-[17px] font-medium leading-tight">{+t.slice(8)}</span>
              </button>
            ))}
          </div>
          <button type="button" disabled={(sayfa + 1) * 7 >= gunler.length} onClick={() => setSayfa((x) => x + 1)} className="grid w-9 shrink-0 place-items-center rounded-lg border border-cizgi-2 disabled:opacity-30" aria-label="Sonraki günler"><Ikon ad="sag" /></button>
        </div>
        {f.tarih && (
          <div className="mt-3 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
            {saatler.map((s) => {
              const a = dolu && uygun(f.tarih, s)
              return <button key={s} type="button" disabled={!a} aria-pressed={f.saat === s} onClick={() => setF((x) => ({ ...x, saat: s }))} className={`tnum h-10 ${cip(f.saat === s).replace('px-3.5', 'px-1')} disabled:border-cizgi disabled:bg-yuzey-2 disabled:text-silik disabled:line-through`}>{s}</button>
            })}
          </div>
        )}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Alan etiket="Ad soyad" zorunlu><input className="girdi" autoComplete="name" maxLength={80} value={f.ad} onChange={d('ad')} /></Alan>
        <Alan etiket="Telefon" zorunlu><input className="girdi tnum" inputMode="tel" autoComplete="tel" placeholder="05.." value={f.telefon} onChange={d('telefon')} /></Alan>
        <Alan etiket="Plaka"><input className="girdi tnum uppercase" maxLength={12} value={f.plaka} onChange={d('plaka')} /></Alan>
        <Alan etiket="Not"><input className="girdi" maxLength={300} value={f.not} onChange={d('not')} /></Alan>
      </div>
      <label className="flex items-start gap-3 text-[13.5px] leading-relaxed text-yazi-2">
        <input type="checkbox" checked={f.kvkk} onChange={(e) => setF((x) => ({ ...x, kvkk: e.target.checked }))} className="mt-1 size-4 accent-yazi" />
        <span>Adımın, telefonumun ve plakamın randevu için {firma.ad} tarafından kullanılmasını kabul ediyorum.</span>
      </label>
      {(hata || (denendi && eksik.length > 0)) && <HataKutusu metin={hata ?? `Eksik: ${eksik.join(', ')}.`} />}
      <Dugme tur="ana" type="submit" disabled={bekle} className="w-full sm:w-auto">{bekle ? 'Gönderiliyor…' : 'Randevu iste'}</Dugme>
    </form>
  )
}
