import { useEffect, useState } from 'react'
import { useOturum, useListe, useKayit } from '../../lib/oturum'
import { Bag, git, useRota, yerelli } from '../../lib/rota'
import { denEki, gunISO, hataMetni, tarih, tarihSaat, telefonGoster, volt as v, waLink } from '../../lib/bicim'
import { Alan, Arama, Bilgiler, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { Liste, ListeBaslik, ListeSatir, useParca } from '../../ui/Liste'
import { GARANTI_KARARLARI, SARJ_SISTEMI, SONUCLAR, sonucOner } from './aku-kurallar'
import { AracMusteriAlanlari, musteriAracHazirla, useAracMusteri } from '../musteriler/musteri-yardim'
import { teklifAdresi } from '../teklifler/teklif-hesap'
import { erisir } from '../index'

const IZGARA = 'md:grid-cols-[7rem_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.2fr)_8.5rem_8.5rem]'
const SEC = '*, musteri:musteriler(id,ad,telefon), arac:araclar(id,marka,model)'

export default function AkuTestleri() {
  const { sorgu } = useRota()
  const [suz, setSuz] = useState(sorgu.get('f') || 'tumu')
  const [ara, setAra] = useState('')
  const [yeni, setYeni] = useState(false)
  const acikId = sorgu.get('ac')
  const l = useListe('aku_testleri', { sec: SEC, sirala: ['test_tarihi', false], limit: 1000, ara: { metin: ara, alanlar: ['plaka', 'kod', 'fatura_no'] } })
  const liste = l.veri ?? []
  const FILTRE = {
    tumu: () => true,
    bugun: (t) => gunISO(t.test_tarihi) === gunISO(),
    garanti: (t) => t.garanti,
    bekleyen: (t) => t.garanti_karari === 'beklemede',
    degistir: (t) => t.sonuc === 'degistir' || t.sonuc === 'arizali',
  }
  const cipler = [
    ['tumu', 'Tümü'],
    ['bugun', 'Bugün'],
    ['garanti', 'Garanti başvuruları'],
    ['bekleyen', 'Karar bekleyen'],
    ['degistir', 'Değişmeli'],
  ].map(([id, ad]) => ({ id, ad, sayi: liste.filter(FILTRE[id]).length }))
  const gorunen = liste.filter(FILTRE[suz])

  const [parca, dahaFazla] = useParca(gorunen)
  return (
    <>
      <SayfaBaslik baslik="Akü testleri" sag={<Dugme tur="ana" ikon="arti" onClick={() => setYeni(true)}>Yeni test</Dugme>} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Cipler secenekler={cipler} deger={suz} onSec={setSuz} />
        <Arama deger={ara} onDegis={setAra} yer="Plaka, test kodu, fatura no" />
      </div>
      <Kart govde="">
        {l.hata ? (
          <div className="p-5"><HataKutusu metin={l.hata} /></div>
        ) : l.yukleniyor ? (
          <Yukleniyor />
        ) : gorunen.length ? (
          <>
            <ListeBaslik izgara={IZGARA} sutunlar={['Tarih', 'Araç', 'Akü', 'Ölçüm', 'Sonuç', 'Garanti']} />
            <Liste>
              {parca.map((t) => (
                <ListeSatir key={t.id} izgara={IZGARA} secili={t.id === acikId} onClick={() => git(`/aku?ac=${t.id}`)}>
                  <span className="flex items-baseline gap-2 text-[12.5px] text-soluk md:block">
                    <span className="md:block">{tarih(t.test_tarihi)}</span>
                    <span className="tnum text-[11.5px]">{t.kod}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block tnum text-[13.5px]">{t.plaka}</span>
                    <span className="block truncate text-[12.5px] text-soluk">{t.musteri?.ad}</span>
                  </span>
                  <span className="min-w-0 truncate text-[13px] text-yazi-2">
                    {t.aku_marka} <span className="text-soluk">{t.aku_model}</span>
                  </span>
                  <span className="tnum text-[12.5px] text-yazi-2">
                    {t.voltaj != null && `${v(t.voltaj)} V`}
                    {t.olculen_cca != null && ` · ${t.olculen_cca}/${t.nominal_cca ?? '—'} A`}
                    {t.saglik != null && ` · %${t.saglik}`}
                  </span>
                  <span className="flex flex-wrap gap-1.5 md:block">
                    <Rozet ton={SONUCLAR[t.sonuc].ton}>{SONUCLAR[t.sonuc].ad}</Rozet>
                    {t.garanti && <span className="md:hidden"><Rozet ton={GARANTI_KARARLARI[t.garanti_karari]?.ton ?? 'cizgi'}>Garanti: {GARANTI_KARARLARI[t.garanti_karari]?.ad ?? 'başvuru'}</Rozet></span>}
                  </span>
                  <span className="hidden md:block">{t.garanti ? <Rozet ton={GARANTI_KARARLARI[t.garanti_karari]?.ton ?? 'cizgi'}>{GARANTI_KARARLARI[t.garanti_karari]?.ad ?? 'Başvuru'}</Rozet> : <span className="text-silik">—</span>}</span>
                </ListeSatir>
              ))}
            </Liste>
            {dahaFazla}
          </>
        ) : (
          <Bos baslik={ara ? 'Aramaya uyan test yok' : 'Bu süzgeçte test yok'} />
        )}
      </Kart>
      <TestPenceresi id={acikId} kapat={() => git('/aku')} />
      <YeniTest acik={yeni} kapat={() => setYeni(false)} />
    </>
  )
}

function OlcumKutusu({ etiket, deger, birim, alt }) {
  return (
    <div className="rounded-lg bg-yuzey-2 px-3 py-2.5">
      <p className="text-[12px] text-soluk">{etiket}</p>
      <p className="tnum mt-1 font-display text-[19px] font-medium tracking-[-0.02em]">
        {deger ?? '—'}
        {deger != null && birim && <span className="ml-0.5 text-[13px] text-soluk">{birim}</span>}
      </p>
      {alt && <p className="text-[11.5px] text-soluk">{alt}</p>}
    </div>
  )
}

function TestPenceresi({ id, kapat }) {
  const { veri, firma, kullanici } = useOturum()
  const { veri: t, hata } = useKayit('aku_testleri', id, SEC)
  const [karar, setKarar] = useState(null)
  const [aciklama, setAciklama] = useState('')
  const [hataK, setHataK] = useState(null)
  const [bekle, setBekle] = useState(false)
  useEffect(() => {
    if (t) {
      setKarar(t.garanti_karari)
      setAciklama(t.aciklama ?? '')
      setHataK(null)
    }
  }, [t])

  const kaydet = async () => {
    setBekle(true)
    setHataK(null)
    try {
      await veri.guncelle('aku_testleri', t.id, { garanti_karari: karar, aciklama: aciklama.trim() || null }, SEC)
      bildir('Garanti kararı kaydedildi')
    } catch (e) {
      setHataK(hataMetni(e))
    } finally {
      setBekle(false)
    }
  }
  const sil = async () => {
    if (!confirm(`${t.kod} silinsin mi? Bu işlem geri alınamaz.`)) return
    try {
      await veri.sil('aku_testleri', t.id)
      bildir(`${t.kod} silindi`)
      kapat()
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    }
  }

  const raporYolu = t ? `/aku/${t.id}/rapor` : '#'
  const waMetin = t
    ? [
        `Merhaba ${t.musteri?.ad ?? ''}, ${denEki(firma.ad)} akü test sonucunuz:`,
        `${t.plaka} · ${t.aku_marka} ${t.aku_model ?? ''}`.trim(),
        [t.voltaj != null && `Voltaj ${v(t.voltaj)} V`, t.olculen_cca != null && `Ölçülen ${t.olculen_cca} A${t.nominal_cca ? ` (etiket ${t.nominal_cca} A)` : ''}`, t.saglik != null && `Sağlık %${t.saglik}`].filter(Boolean).join(' · '),
        `Sonuç: ${SONUCLAR[t.sonuc].uzun}.`,
        t.garanti && t.garanti_karari && `Garanti: ${GARANTI_KARARLARI[t.garanti_karari].ad}.`,
        `Rapor no: ${t.kod}`,
      ].filter(Boolean).join('\n')
    : ''

  return (
    <Pencere
      acik={!!id}
      kapat={kapat}
      genis
      baslik={t ? `${t.plaka} · ${SONUCLAR[t.sonuc].uzun}` : 'Akü testi'}
      ust={t && `${t.kod} · ${tarihSaat(t.test_tarihi)}`}
      alt={
        t && (
          <>
            {kullanici.rol === 'yonetici' && <Dugme tur="tehlike" ikon="cop" onClick={sil} className="mr-auto">Sil</Dugme>}
            <Dugme as="a" href={yerelli(raporYolu)} target="_blank" rel="opener" ikon="yazdir">Müşteri raporu</Dugme>
            {t.musteri?.telefon && (
              <Dugme as="a" href={waLink(t.musteri.telefon, waMetin)} target="_blank" rel="noopener noreferrer" ikon="whatsapp">WhatsApp’la gönder</Dugme>
            )}
          </>
        )
      }
    >
      {hata && <HataKutusu metin={hata} />}
      {t && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <OlcumKutusu etiket="Voltaj" deger={t.voltaj != null ? v(t.voltaj) : null} birim="V" />
            <OlcumKutusu etiket="Ölçülen CCA" deger={t.olculen_cca} birim="A" alt={t.nominal_cca ? `Etiket ${t.nominal_cca} A` : null} />
            <OlcumKutusu etiket="Sağlık" deger={t.saglik != null ? `%${t.saglik}` : null} />
            <OlcumKutusu etiket="Şarj" deger={t.sarj != null ? `%${t.sarj}` : null} alt={t.sarj_sistemi ? `Şarj sistemi: ${SARJ_SISTEMI[t.sarj_sistemi].toLocaleLowerCase('tr')}` : null} />
          </div>
          {['degistir', 'arizali'].includes(t.sonuc) && !t.garanti && erisir('teklifler', kullanici.rol) && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-cizgi px-4 py-3">
              <span className="flex-1 text-[13.5px]">Akü değişmeli. Müşteriye fiyat vermek için teklif hazırlayın.</span>
              <Dugme as={Bag} boyut="kucuk" ikon="belge" to={teklifAdresi({ ad: t.musteri?.ad, telefon: t.musteri?.telefon, plaka: t.plaka, kalemler: [{ adet: 1, ad: `Akü ${t.aku_model ?? ''}`.trim() }] })}>Teklif hazırla</Dugme>
            </div>
          )}
          <Bilgiler
            satirlar={[
              ['Müşteri', t.musteri ? <Bag to={`/musteriler/${t.musteri.id}`} className="underline underline-offset-4">{t.musteri.ad}</Bag> : null],
              ['Telefon', t.musteri?.telefon ? telefonGoster(t.musteri.telefon) : null],
              ['Araç', t.arac ? [t.arac.marka, t.arac.model].filter(Boolean).join(' ') || null : null],
              ['Akü', `${t.aku_marka}${t.aku_model ? ` · ${t.aku_model}` : ''}`],
              ['Sonuç', <Rozet key="s" ton={SONUCLAR[t.sonuc].ton}>{SONUCLAR[t.sonuc].ad}</Rozet>],
              ...(t.garanti ? [['Fatura no', t.fatura_no], ['Satış tarihi', t.satis_tarihi ? tarih(t.satis_tarihi) : null]] : []),
              ...(!t.garanti ? [['Açıklama', t.aciklama]] : []),
            ]}
          />
          {t.garanti && (
            <div className="space-y-4 rounded-xl border border-cizgi p-4">
              <p className="text-[13.5px] font-semibold">Garanti kararı</p>
              {hataK && <HataKutusu metin={hataK} />}
              <Secenek etiket="Karar" secenekler={Object.entries(GARANTI_KARARLARI).map(([k, g]) => [k, g.ad])} deger={karar} onSec={setKarar} />
              <Alan etiket="Açıklama" ipucu={karar === 'kabul_edilmedi' ? 'Müşteriye verilecek gerekçe: ölçüm, kaçak akım, kullanım…' : null}>
                <textarea className="girdi" rows={3} value={aciklama} onChange={(e) => setAciklama(e.target.value)} />
              </Alan>
              <Dugme tur="ana" disabled={bekle || (karar === t.garanti_karari && aciklama === (t.aciklama ?? ''))} onClick={kaydet}>
                Kararı kaydet
              </Dugme>
            </div>
          )}
        </div>
      )}
    </Pencere>
  )
}

const BOS = { aku_marka: 'İnci Akü', aku_model: '', kapasite_ah: '', nominal_cca: '', voltaj: '', olculen_cca: '', saglik: '', sarj: '', sarj_sistemi: 'normal', sonuc: null, garanti: false, fatura_no: '', satis_tarihi: '', garanti_karari: 'beklemede', aciklama: '' }

function YeniTest({ acik, kapat }) {
  const { veri, kullanici } = useOturum()
  const am = useAracMusteri()
  const [f, setF] = useState(BOS)
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const d = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }))
  const n = (s) => (s === '' || s == null ? null : Number(String(s).replace(',', '.')))
  const oneri = sonucOner({ ...f, voltaj: n(f.voltaj) })

  // Plakadaki aracın akü tipi biliniyorsa doldur
  useEffect(() => {
    const t = am.d.bulunan?.aku_tipi
    if (!t) return
    const [ah, cca] = t.match(/\d+/g)?.map(Number) ?? []
    setF((x) => ({ ...x, aku_model: x.aku_model || t, kapasite_ah: x.kapasite_ah || ah || '', nominal_cca: x.nominal_cca || cca || '' }))
  }, [am.d.bulunan])

  const olcumEksik = f.garanti && (n(f.voltaj) == null || n(f.olculen_cca) == null || n(f.saglik) == null)
  const gerekceEksik = f.garanti && f.garanti_karari === 'kabul_edilmedi' && f.aciklama.trim().length < 10
  const gecerli = am.gecerli && f.sonuc && !olcumEksik && !gerekceEksik

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const { musteri_id, arac_id } = await musteriAracHazirla(veri, am.deger)
      const k = await veri.ekle('aku_testleri', {
        musteri_id, arac_id, plaka: am.plaka,
        aku_marka: f.aku_marka.trim() || 'İnci Akü', aku_model: f.aku_model.trim() || (f.kapasite_ah && f.nominal_cca ? `${f.kapasite_ah} Ah ${f.nominal_cca} A` : null),
        kapasite_ah: n(f.kapasite_ah), nominal_cca: n(f.nominal_cca), voltaj: n(f.voltaj), olculen_cca: n(f.olculen_cca), saglik: n(f.saglik), sarj: n(f.sarj),
        sarj_sistemi: f.sarj_sistemi || null, sonuc: f.sonuc, garanti: f.garanti,
        fatura_no: f.garanti ? f.fatura_no.trim() || null : null, satis_tarihi: f.garanti ? f.satis_tarihi || null : null,
        garanti_karari: f.garanti ? f.garanti_karari : null, aciklama: f.aciklama.trim() || null, test_eden: kullanici.id,
      })
      bildir(`${k.kod} kaydedildi`)
      setF(BOS)
      am.setD({ plakaGirdi: '', ad: '', telefonGirdi: '', bulunan: null, arandi: false })
      kapat()
      // Sıradaki iş müşteriye rapor vermek: kaydedilen test hemen açılsın
      git(`/aku?ac=${k.id}`)
    } catch (e) {
      setHata(hataMetni(e))
    } finally {
      setBekle(false)
    }
  }

  const sayiAlani = (k, etiket, birim, ek = {}) => (
    <Alan etiket={`${etiket}${birim ? ` (${birim})` : ''}`} zorunlu={f.garanti && ['voltaj', 'olculen_cca', 'saglik'].includes(k)}>
      <input className="girdi tnum" inputMode="decimal" value={f[k]} onChange={d(k)} {...ek} />
    </Alan>
  )

  return (
    <Pencere
      acik={acik}
      kapat={kapat}
      genis
      baslik="Yeni akü testi"
      alt={
        <>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme>
        </>
      }
    >
      <div className="space-y-7">
        {hata && <HataKutusu metin={hata} />}
        <section className="space-y-4">
          <h3 className="text-[13.5px] font-semibold">Araç ve müşteri</h3>
          <AracMusteriAlanlari am={am} />
        </section>
        <section className="space-y-4">
          <h3 className="text-[13.5px] font-semibold">Akü</h3>
          <div className="grid gap-4 sm:grid-cols-4">
            <Alan etiket="Marka" className="sm:col-span-2">
              <input className="girdi" value={f.aku_marka} onChange={d('aku_marka')} list="aku-markalari" />
            </Alan>
            {sayiAlani('kapasite_ah', 'Kapasite', 'Ah')}
            {sayiAlani('nominal_cca', 'Etiket CCA', 'A')}
            <Alan etiket="Model / tip" className="sm:col-span-4">
              <input className="girdi" value={f.aku_model} onChange={d('aku_model')} placeholder="72 Ah 680 A" />
            </Alan>
          </div>
          <datalist id="aku-markalari">
            {['İnci Akü', 'Mutlu', 'Varta', 'Bosch', 'Yiğit'].map((m) => <option key={m} value={m} />)}
          </datalist>
        </section>
        <section className="space-y-4">
          <h3 className="text-[13.5px] font-semibold">Ölçüm</h3>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {sayiAlani('voltaj', 'Voltaj', 'V', { placeholder: '12,6' })}
            {sayiAlani('olculen_cca', 'Ölçülen CCA', 'A')}
            {sayiAlani('saglik', 'Sağlık', '%')}
            {sayiAlani('sarj', 'Şarj', '%')}
          </div>
          <Secenek etiket="Şarj sistemi (dinamo)" secenekler={Object.entries(SARJ_SISTEMI)} deger={f.sarj_sistemi} onSec={d('sarj_sistemi')} />
          <div className="space-y-2">
            <Secenek etiket="Sonuç" zorunlu secenekler={Object.entries(SONUCLAR).map(([k, s]) => [k, s.ad])} deger={f.sonuc} onSec={d('sonuc')} />
            {oneri.sonuc && (
              <p className="text-[12.5px] text-soluk">
                Ölçümlere göre öneri: <span className="font-medium text-yazi">{SONUCLAR[oneri.sonuc].ad}</span>
                {oneri.neden && ` (${oneri.neden})`}
                {f.sonuc !== oneri.sonuc && (
                  <button type="button" onClick={() => d('sonuc')(oneri.sonuc)} className="ml-2 underline underline-offset-4">
                    Uygula
                  </button>
                )}
              </p>
            )}
          </div>
        </section>
        <section className="space-y-4">
          <label className="flex items-center gap-3 text-[14px] font-medium">
            <input type="checkbox" checked={f.garanti} onChange={d('garanti')} className="size-4 accent-yazi" />
            Garanti başvurusu
          </label>
          {f.garanti && (
            <div className="space-y-4 rounded-xl border border-cizgi p-4">
              {olcumEksik && <p className="text-[12.5px] text-uyari">Garanti başvurusunda voltaj, ölçülen CCA ve sağlık zorunlu.</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <Alan etiket="Fatura no">
                  <input className="girdi tnum" value={f.fatura_no} onChange={d('fatura_no')} />
                </Alan>
                <Alan etiket="Satış tarihi">
                  <input type="date" className="girdi" value={f.satis_tarihi} max={gunISO()} onChange={d('satis_tarihi')} />
                </Alan>
              </div>
              <Secenek etiket="Karar" secenekler={Object.entries(GARANTI_KARARLARI).map(([k, g]) => [k, g.ad])} deger={f.garanti_karari} onSec={d('garanti_karari')} />
            </div>
          )}
          <Alan etiket="Açıklama" zorunlu={gerekceEksik} hata={gerekceEksik && f.aciklama ? 'Gerekçe en az 10 karakter olmalı.' : null} ipucu={f.garanti && f.garanti_karari === 'kabul_edilmedi' ? 'Garanti kabul edilmediyse gerekçe zorunlu; müşteri raporunda görünür.' : 'Müşteri raporunda görünür.'}>
            <textarea className="girdi" rows={3} value={f.aciklama} onChange={d('aciklama')} />
          </Alan>
        </section>
      </div>
    </Pencere>
  )
}

