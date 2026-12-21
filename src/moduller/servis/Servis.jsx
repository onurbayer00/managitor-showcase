/* Servis (Eurorepar) iş emirleri: lastik ve akü satışından ayrı ekran. Araç kabul → işlemde → parça bekliyor →
   hazır → teslim. Teslimde ödeme alınır, tutar günlük satışa "Servis" olarak geçer. */

import { useEffect, useState } from 'react'
import { useOturum, useKayit, useListe } from '../../lib/oturum'
import { Bag, git, useRota, yerelli } from '../../lib/rota'
import { gunISO, hataMetni, para, saat, sayi, sayiOku, tarih, tarihKisa, tarihSaat, telefonGoster, telLink, waLink } from '../../lib/bicim'
import { Alan, Arama, Bilgiler, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { Liste, ListeBaslik, ListeSatir, useParca } from '../../ui/Liste'
import Ikon from '../../ui/Ikon'
import { AracMusteriAlanlari, musteriAracHazirla, useAracMusteri } from '../musteriler/musteri-yardim'
import { islemMetni } from '../randevular/randevu-kurallar'
import { hesapla } from '../teklifler/teklif-hesap'
import { ODEMELER } from '../satis/satis-hesap'
import { ACIK_DURUM, KONTROL, KONTROL_SONUC, SERVIS_DURUM, hazirMesaji, servisRandevusu } from './servis-kurallar'

const IZGARA = 'md:grid-cols-[7rem_8rem_minmax(0,1fr)_minmax(0,1.4fr)_8rem_8rem]'

export default function Servis() {
  const { firma, kullanici } = useOturum()
  const { sorgu } = useRota()
  const [sekme, setSekme] = useState('acik')
  const [ara, setAra] = useState('')
  const [yeni, setYeni] = useState(null)
  const acikId = sorgu.get('ac')
  const bugun = gunISO()
  const l = useListe('is_emirleri', { limit: 3000, ara: { metin: ara, alanlar: ['plaka', 'ad', 'telefon', 'kod'] } })
  const r = useListe('randevular', { esit: { tarih: bugun }, sirala: ['saat', true] })
  const liste = l.veri ?? []
  const acik = liste.filter((e) => ACIK_DURUM.includes(e.durum))
  const biten = liste.filter((e) => !ACIK_DURUM.includes(e.durum))
  const buAy = liste.filter((e) => e.durum === 'teslim' && gunISO(e.teslim_tarihi).slice(0, 7) === bugun.slice(0, 7))
  const randevular = (r.veri ?? []).filter((x) => servisRandevusu(x) && ['onaylandi', 'geldi', 'yeni'].includes(x.durum))
  const acilmis = new Set(liste.filter((e) => gunISO(e.olusturma) === bugun).map((e) => e.randevu_id).filter(Boolean))
  const [parca, dahaFazla] = useParca(biten)
  const servis = firma.servis ?? { ad: 'Servis' }
  const ac = (e) => git(`/servis?ac=${e.id}`)

  return (
    <>
      <SayfaBaslik
        baslik={
          <span className="flex flex-wrap items-center gap-3">
            {servis.ad}
            {servis.logo && <img src={servis.logo} alt="" className="h-8 w-auto rounded-md" />}
          </span>
        }
        alt={l.veri ? `Serviste ${acik.length} araç · bu ay ${buAy.length} teslim` : null}
        sag={<Dugme tur="ana" ikon="arti" onClick={() => setYeni({})}>Araç kabul</Dugme>}
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Cipler etiket="Görünüm" secenekler={[{ id: 'acik', ad: 'Servisteki araçlar', sayi: acik.length }, { id: 'gecmis', ad: 'Geçmiş' }]} deger={sekme} onSec={setSekme} />
        <Arama deger={ara} onDegis={setAra} yer="Plaka, ad, telefon, iş emri no" />
      </div>

      {l.hata ? (
        <HataKutusu metin={l.hata} />
      ) : l.yukleniyor ? (
        <Kart govde=""><Yukleniyor /></Kart>
      ) : sekme === 'acik' ? (
        <div className="space-y-5">
          <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
            {ACIK_DURUM.map((d) => {
              const isler = acik.filter((e) => e.durum === d).sort((a, b) => ((a.tahmini ?? 'z') < (b.tahmini ?? 'z') ? -1 : 1))
              return (
                <section key={d} className="rounded-xl border border-cizgi bg-yuzey-2 p-2.5">
                  <h2 className="flex items-center justify-between px-1.5 pb-2.5 pt-1 text-[13.5px] font-semibold">{SERVIS_DURUM[d].ad} <span className="tnum font-normal text-soluk">{isler.length}</span></h2>
                  <ul className="space-y-2">
                    {isler.map((e) => (
                      <li key={e.id}>
                        <button type="button" onClick={() => ac(e)} className="block w-full rounded-lg border border-cizgi bg-yuzey p-3 text-left transition-colors hover:border-yazi">
                          <span className="flex items-baseline justify-between gap-2"><span className="tnum text-[15px] font-semibold">{e.plaka}</span>{e.tahmini && <span className={`tnum text-[12px] ${new Date(e.tahmini) < new Date() && d !== 'hazir' ? 'text-kotu' : 'text-soluk'}`}>{gunISO(e.tahmini) === bugun ? saat(e.tahmini) : tarihKisa(e.tahmini)}</span>}</span>
                          <span className="block truncate text-[12.5px] text-soluk">{[e.marka, e.model].filter(Boolean).join(' ')} · {e.ad}</span>
                          <span className="mt-1.5 block text-[13px] leading-snug">{e.sikayet}</span>
                          <span className="mt-2 flex items-center justify-between gap-2 text-[12px] text-soluk"><span className="truncate">{e.teknisyen ?? 'Usta atanmadı'}</span>{e.toplam > 0 && <span className="tnum">{para(e.toplam)}</span>}</span>
                        </button>
                      </li>
                    ))}
                    {!isler.length && <li className="px-1.5 pb-2 text-[12.5px] text-soluk">Araç yok</li>}
                  </ul>
                </section>
              )
            })}
          </div>
          <Kart baslik="Bugünkü servis randevuları" sag={<Bag to="/randevular" className="text-[12.5px] text-soluk hover:text-yazi">Bütün randevular →</Bag>} govde="">
            {randevular.length ? (
              <ul className="divide-y divide-cizgi">
                {randevular.map((x) => (
                  <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-[13.5px]">
                    <span className="tnum w-12 font-medium">{x.saat}</span>
                    <span className="min-w-0 flex-1 basis-48"><span className="tnum font-medium">{x.plaka ?? x.ad}</span>{x.plaka && <span className="text-soluk"> · {x.ad}</span>}<span className="block text-[12.5px] text-soluk">{islemMetni(x.islemler)}</span></span>
                    {acilmis.has(x.id) ? <Rozet ton="cizgi">İş emri açıldı</Rozet> : <Dugme boyut="kucuk" onClick={() => setYeni({ randevu: x })}>İş emri aç</Dugme>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-5 text-[13.5px] text-soluk">Bugün bakım, ön düzen ya da onarım randevusu yok.</p>
            )}
          </Kart>
        </div>
      ) : (
        <Kart govde="">
          {biten.length ? (
            <>
              <ListeBaslik izgara={IZGARA} sutunlar={['Teslim', 'Plaka', 'Müşteri', 'İş', { ad: 'Tutar', sag: true }, 'Durum']} />
              <Liste>
                {parca.map((e) => (
                  <ListeSatir key={e.id} izgara={IZGARA} secili={e.id === acikId} onClick={() => ac(e)}>
                    <span className="text-[13px] text-soluk">{tarih(e.teslim_tarihi ?? e.guncelleme)}</span>
                    <span className="tnum font-medium">{e.plaka}</span>
                    <span className="min-w-0 truncate">{e.ad}</span>
                    <span className="min-w-0 truncate text-[13px] text-yazi-2">{e.sikayet}</span>
                    <span className="tnum md:text-right">{e.toplam > 0 ? para(e.toplam) : '—'}</span>
                    <span><Rozet ton={SERVIS_DURUM[e.durum].ton}>{SERVIS_DURUM[e.durum].ad}</Rozet></span>
                  </ListeSatir>
                ))}
              </Liste>
              {dahaFazla}
            </>
          ) : (
            <Bos baslik="Kapanmış iş emri yok" />
          )}
        </Kart>
      )}
      <IsEmri id={acikId} kapat={() => git('/servis')} kullanici={kullanici} />
      {yeni && <AracKabul ilk={yeni} kapat={() => setYeni(null)} />}
    </>
  )
}

function AracKabul({ ilk, kapat }) {
  const { veri, kullanici } = useOturum()
  const x = ilk.randevu
  const am = useAracMusteri({ plaka: x?.plaka, ad: x?.ad, telefon: x?.telefon }, { plakaZorunlu: true, telefonZorunlu: true })
  const arac = am.d.bulunan
  const [f, setF] = useState({ marka: '', model: '', km: '', sikayet: x ? [islemMetni(x.islemler), x.musteri_notu].filter(Boolean).join('. ') : '', tahmini: '' })
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const d = (k) => (e) => setF((y) => ({ ...y, [k]: e.target.value }))
  const gecerli = am.gecerli && f.sikayet.trim().length >= 3 && (!f.km || sayiOku(f.km) >= 0)
  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const { musteri_id, arac_id } = await musteriAracHazirla(veri, { ...am.deger, marka: f.marka.trim(), model: f.model.trim() })
      const e = await veri.ekle('is_emirleri', {
        musteri_id, arac_id, randevu_id: x?.id ?? null, ad: am.deger.ad, telefon: am.deger.telefon, plaka: am.deger.plaka, marka: arac?.marka ?? (f.marka.trim() || null), model: arac?.model ?? (f.model.trim() || null),
        km: f.km ? Math.round(sayiOku(f.km)) : null, sikayet: f.sikayet.trim(), tahmini: f.tahmini ? new Date(f.tahmini).toISOString() : null, durum: 'kabul', teknisyen: null, notlar: null, sonraki_bakim_km: null, sonraki_bakim_tarihi: null, acan: kullanici.id,
      })
      if (x && x.durum !== 'geldi') await veri.guncelle('randevular', x.id, { durum: 'geldi', musteri_id, arac_id })
      bildir(`${e.kod} açıldı`)
      kapat()
      git(`/servis?ac=${e.id}`)
    } catch (err) {
      setHata(hataMetni(err))
      setBekle(false)
    }
  }
  return (
    <Pencere acik kapat={kapat} baslik="Araç kabul" ust={x ? `${x.saat} randevusu` : null} alt={<><Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>İş emri aç</Dugme></>}>
      <div className="space-y-5">
        {hata && <HataKutusu metin={hata} />}
        <AracMusteriAlanlari am={am} />
        {!arac?.marka && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Alan etiket="Marka"><input className="girdi" value={f.marka} onChange={d('marka')} /></Alan>
            <Alan etiket="Model"><input className="girdi" value={f.model} onChange={d('model')} /></Alan>
          </div>
        )}
        <Alan etiket="Şikâyet ya da istenen iş" zorunlu><textarea className="girdi" rows={3} maxLength={1000} value={f.sikayet} onChange={d('sikayet')} placeholder="Ör. Frene basınca ses geliyor" /></Alan>
        <div className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Kilometre" hata={f.km && sayiOku(f.km) == null ? 'Yalnız rakam yazın' : null}><input className="girdi tnum" inputMode="numeric" value={f.km} onChange={d('km')} /></Alan>
          <Alan etiket="Tahmini teslim"><input type="datetime-local" className="girdi" value={f.tahmini} onChange={d('tahmini')} /></Alan>
        </div>
      </div>
    </Pencere>
  )
}

const bosIs = (tip) => ({ tip, ad: '', adet: '1', birim: tip === 'parca' ? 'adet' : 'işlem', fiyat: '', kdv: 20, parca_no: '' })
const yazi = (k) => ({ ...k, adet: String(k.adet).replace('.', ','), fiyat: sayi(k.fiyat, 2), parca_no: k.parca_no ?? '' })
const sayisal = (k) => ({ tip: k.tip, ad: k.ad.trim(), adet: sayiOku(k.adet) ?? 0, birim: k.birim, fiyat: sayiOku(k.fiyat) ?? 0, iskonto: 0, kdv: k.kdv, parca_no: k.parca_no?.trim() || null })

function IsEmri({ id, kapat }) {
  const { veri, firma, kullanici } = useOturum()
  const { veri: e, hata } = useKayit('is_emirleri', id)
  const [f, setF] = useState(null)
  const [teslim, setTeslim] = useState(null)
  const [bekle, setBekle] = useState(false)
  useEffect(() => {
    setTeslim(null)
    if (e) setF({ teknisyen: e.teknisyen ?? '', km: e.km ?? '', notlar: e.notlar ?? '', kalemler: e.kalemler.map(yazi), kontrol: e.kontrol ?? {}, sonraki_bakim_km: e.sonraki_bakim_km ?? '', sonraki_bakim_tarihi: e.sonraki_bakim_tarihi ?? '' })
  }, [e])
  if (!id) return null
  const acik = e && ACIK_DURUM.includes(e.durum)
  const dolu = (f?.kalemler ?? []).filter((k) => k.ad.trim())
  const kalemler = dolu.map(sayisal)
  const h = hesapla(kalemler, true)
  const hatali = dolu.some((k) => !(sayiOku(k.adet) > 0) || sayiOku(k.fiyat) == null)
  const alanlar = f && {
    teknisyen: f.teknisyen.trim() || null, km: f.km === '' ? null : Math.round(sayiOku(f.km) ?? 0), notlar: f.notlar.trim() || null, kalemler, toplam: h.toplam, kontrol: f.kontrol,
    sonraki_bakim_km: f.sonraki_bakim_km === '' ? null : Math.round(sayiOku(f.sonraki_bakim_km) ?? 0), sonraki_bakim_tarihi: f.sonraki_bakim_tarihi || null,
  }
  const onceki = e && JSON.stringify([e.teknisyen ?? null, e.km ?? null, e.notlar ?? null, e.kalemler.map((k) => [k.tip, k.ad, +k.adet, +k.fiyat, k.parca_no ?? null]), e.kontrol ?? {}, e.sonraki_bakim_km ?? null, e.sonraki_bakim_tarihi ?? null])
  const simdi = f && JSON.stringify([alanlar.teknisyen, alanlar.km, alanlar.notlar, kalemler.map((k) => [k.tip, k.ad, k.adet, k.fiyat, k.parca_no]), f.kontrol, alanlar.sonraki_bakim_km, alanlar.sonraki_bakim_tarihi])
  const degisti = e && f && onceki !== simdi

  const kaydet = async (ek = {}, mesaj = 'İş emri kaydedildi') => {
    setBekle(true)
    try {
      await veri.guncelle('is_emirleri', e.id, { ...alanlar, ...ek })
      bildir(mesaj)
      return true
    } catch (err) {
      bildir(hataMetni(err), { ton: 'kotu' })
      return false
    } finally {
      setBekle(false)
    }
  }
  const teslimEt = async () => {
    if (degisti && !(await kaydet())) return
    setBekle(true)
    try {
      const r = await veri.cagir('is_emri_teslim', { p_id: e.id, p_odeme: teslim })
      bildir(`${e.plaka} teslim edildi${r.satis_id ? '; tutar günlük satışa geçti' : ''}`)
      setTeslim(null)
    } catch (err) {
      bildir(hataMetni(err), { ton: 'kotu' })
    } finally {
      setBekle(false)
    }
  }
  const kd = (i, alan) => (ev) => setF((x) => ({ ...x, kalemler: x.kalemler.map((k, j) => (j === i ? { ...k, [alan]: ev.target.value } : k)) }))
  const d = (k) => (ev) => setF((x) => ({ ...x, [k]: ev.target.value }))
  const SIRADAKI = { kabul: ['islemde'], islemde: ['hazir', 'parca'], parca: ['islemde'], hazir: ['islemde'] }

  return (
    <Pencere
      acik
      kapat={kapat}
      genis
      baslik={e ? <span className="tnum">{e.plaka} <span className="font-normal text-soluk">{[e.marka, e.model].filter(Boolean).join(' ')}</span></span> : 'İş emri'}
      ust={e && `${e.kod} · ${tarihSaat(e.olusturma)}`}
      alt={
        e && f && (
          <>
            <Dugme as="a" href={yerelli(`/servis/${e.id}/yazdir`)} target="_blank" rel="opener" ikon="yazdir" className="mr-auto">Servis formu</Dugme>
            {acik && <Dugme disabled={!degisti || hatali || bekle} onClick={() => kaydet()}>Kaydet</Dugme>}
            {acik && <Dugme tur="ana" disabled={hatali || bekle} onClick={() => setTeslim(e.musteri_id ? 'kart' : 'kart')}>Teslim et</Dugme>}
          </>
        )
      }
    >
      {hata && <HataKutusu metin={hata} />}
      {e && f && (
        <div className="space-y-7">
          {teslim && acik && (
            <section className="space-y-4 rounded-xl border border-yazi p-4">
              <p className="flex items-baseline justify-between text-[14px] font-semibold"><span>Teslim ve ödeme</span><span className="tnum">{para(h.toplam)}</span></p>
              {h.toplam > 0 ? <Secenek etiket="Ödeme" secenekler={Object.entries(ODEMELER).filter(([k]) => k !== 'cari' || e.musteri_id)} deger={teslim} onSec={setTeslim} /> : <p className="text-[13px] text-soluk">İşlem yazılmamış; ücretsiz teslim edilecek.</p>}
              <div className="flex gap-2"><Dugme tur="ana" disabled={bekle} onClick={teslimEt}>Teslim et</Dugme><Dugme tur="sade" onClick={() => setTeslim(null)}>Vazgeç</Dugme></div>
            </section>
          )}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Rozet ton={SERVIS_DURUM[e.durum].ton}>{SERVIS_DURUM[e.durum].ad}</Rozet>
              {acik && (
                <span className="flex flex-wrap items-center gap-2">
                  <Ikon ad="sag" className="size-3.5 text-silik" />
                  {SIRADAKI[e.durum].map((y) => <Dugme key={y} boyut="kucuk" disabled={bekle || hatali} onClick={() => kaydet({ durum: y }, `${e.plaka}: ${SERVIS_DURUM[y].ad.toLocaleLowerCase('tr')}`)}>{SERVIS_DURUM[y].ad}</Dugme>)}
                </span>
              )}
            </div>
            <p className="text-[15px]">{e.sikayet}</p>
            <div className="flex flex-wrap gap-2">
              <Dugme as="a" boyut="kucuk" href={telLink(e.telefon)} ikon="telefon"><span>{e.ad} · <span className="tnum">{telefonGoster(e.telefon)}</span></span></Dugme>
              {e.durum === 'hazir' && <Dugme as="a" boyut="kucuk" href={waLink(e.telefon, hazirMesaji(e, firma, kullanici.ad))} target="_blank" rel="noopener noreferrer" ikon="whatsapp">Araç hazır mesajı</Dugme>}
              {e.musteri_id && <Dugme as={Bag} boyut="kucuk" to={`/musteriler/${e.musteri_id}`}>Müşteri kartı</Dugme>}
            </div>
          </section>

          {acik ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Alan etiket="Usta"><input className="girdi" value={f.teknisyen} onChange={d('teknisyen')} /></Alan>
                <Alan etiket="Kilometre"><input className="girdi tnum" inputMode="numeric" value={f.km} onChange={d('km')} /></Alan>
              </div>
              <section className="space-y-3">
                <h3 className="text-[13.5px] font-semibold">Parça ve işçilik</h3>
                <ul className="space-y-2">
                  {f.kalemler.map((k, i) => (
                    <li key={i} className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.25rem] items-center gap-2 max-sm:rounded-lg max-sm:border max-sm:border-cizgi max-sm:p-2 sm:grid-cols-[4.5rem_minmax(0,1fr)_7rem_4rem_7rem_2.25rem]">
                      <span className="text-[12.5px] text-soluk">{k.tip === 'parca' ? 'Parça' : 'İşçilik'}</span>
                      <input className="girdi max-sm:col-span-2" value={k.ad} onChange={kd(i, 'ad')} placeholder={k.tip === 'parca' ? 'Ör. Ön fren balatası' : 'Ör. Balata değişimi'} aria-label={`${i + 1}. iş adı`} />
                      {k.tip === 'parca' ? <input className="girdi tnum max-sm:col-span-3" value={k.parca_no} onChange={kd(i, 'parca_no')} placeholder="Parça no" aria-label={`${i + 1}. parça no`} /> : <span className="max-sm:hidden" />}
                      <input className="girdi tnum text-right" inputMode="decimal" value={k.adet} onChange={kd(i, 'adet')} aria-label={`${i + 1}. iş adet`} />
                      <input className="girdi tnum text-right" inputMode="decimal" value={k.fiyat} onChange={kd(i, 'fiyat')} placeholder="0,00" aria-label={`${i + 1}. iş fiyat`} />
                      <button type="button" onClick={() => setF((x) => ({ ...x, kalemler: x.kalemler.filter((_, j) => j !== i) }))} className="grid size-9 place-items-center rounded-lg text-soluk hover:bg-yuzey-2 hover:text-kotu" aria-label={`${i + 1}. işi sil`}><Ikon ad="cop" /></button>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center gap-2">
                  <Dugme boyut="kucuk" ikon="arti" onClick={() => setF((x) => ({ ...x, kalemler: [...x.kalemler, bosIs('parca')] }))}>Parça</Dugme>
                  <Dugme boyut="kucuk" ikon="arti" onClick={() => setF((x) => ({ ...x, kalemler: [...x.kalemler, bosIs('iscilik')] }))}>İşçilik</Dugme>
                  <span className="ml-auto text-[14px]">Toplam (KDV dahil) <span className="tnum font-semibold">{para(h.toplam)}</span></span>
                </div>
                {hatali && <p className="text-[12.5px] text-kotu">Her satırda adet ve fiyat olmalı.</p>}
              </section>
              <section>
                <h3 className="mb-2 text-[13.5px] font-semibold">Kontrol listesi</h3>
                <ul className="grid gap-x-8 sm:grid-cols-2">
                  {Object.entries(KONTROL).map(([k, ad]) => (
                    <li key={k} className="flex items-center justify-between gap-3 border-b border-cizgi py-2 text-[13.5px]">
                      {ad}
                      <span role="group" aria-label={ad} className="flex gap-1">
                        {Object.entries(KONTROL_SONUC).map(([v, s]) => {
                          const on = f.kontrol[k] === v
                          return <button key={v} type="button" aria-pressed={on} onClick={() => setF((x) => ({ ...x, kontrol: { ...x.kontrol, [k]: on ? undefined : v } }))} className={`h-7 rounded-md border px-2 text-[12px] transition-colors ${on ? { iyi: 'border-iyi bg-iyi-zemin text-iyi', uyari: 'border-uyari bg-uyari-zemin text-uyari', kotu: 'border-kotu bg-kotu-zemin text-kotu' }[s.ton] : 'border-cizgi-2 text-soluk hover:border-yazi'}`}>{s.ad}</button>
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="grid gap-4 sm:grid-cols-2">
                <Alan etiket="Sonraki bakım (km)"><input className="girdi tnum" inputMode="numeric" value={f.sonraki_bakim_km} onChange={d('sonraki_bakim_km')} /></Alan>
                <Alan etiket="Sonraki bakım tarihi"><input type="date" className="girdi" value={f.sonraki_bakim_tarihi} onChange={d('sonraki_bakim_tarihi')} /></Alan>
                <Alan etiket="Not" className="sm:col-span-2"><textarea className="girdi" rows={2} value={f.notlar} onChange={d('notlar')} maxLength={1000} /></Alan>
              </section>
              <button type="button" className="text-[12.5px] text-soluk underline underline-offset-4 hover:text-kotu" onClick={() => confirm(`${e.kod} iptal edilsin mi?`) && kaydet({ durum: 'iptal' }, `${e.kod} iptal edildi`)}>İş emrini iptal et</button>
            </>
          ) : (
            <>
              <ul className="divide-y divide-cizgi">
                {h.satirlar.map((k, i) => <li key={i} className="flex justify-between gap-4 py-2.5 text-[13.5px]"><span>{k.ad} <span className="tnum text-soluk">· {sayi(k.adet)} {k.birim}</span></span><span className="tnum">{para(k.tutar)}</span></li>)}
                <li className="flex justify-between py-2.5 font-medium"><span>Toplam</span><span className="tnum">{para(h.toplam)}</span></li>
              </ul>
              <Bilgiler satirlar={[['Teslim', e.teslim_tarihi ? tarihSaat(e.teslim_tarihi) : null], ['Usta', e.teknisyen], ['Kilometre', e.km ? sayi(e.km) : null], ['Sonraki bakım', [e.sonraki_bakim_km && `${sayi(e.sonraki_bakim_km)} km`, e.sonraki_bakim_tarihi && tarih(e.sonraki_bakim_tarihi)].filter(Boolean).join(' · ') || null], ['Satış', e.satis_id ? <Bag to={`/satislar?ac=${e.satis_id}&gun=${gunISO(e.teslim_tarihi)}`} className="underline underline-offset-4">Satışı aç</Bag> : undefined], ['Not', e.notlar]]} />
            </>
          )}
        </div>
      )}
    </Pencere>
  )
}
