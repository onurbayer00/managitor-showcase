import { useEffect, useMemo, useState } from 'react'
import { useOturum, useListe, useKayit } from '../../lib/oturum'
import { Bag, git, useRota } from '../../lib/rota'
import { denEki, goreli, hataMetni, plakaDuzelt, tarihSaat, telefonGoster, telefonTemizle, telLink, waLink } from '../../lib/bicim'
import { Alan, Arama, Bilgiler, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { Liste, ListeBaslik, ListeSatir, useParca } from '../../ui/Liste'
import { DURUMLAR, KAYNAKLAR, KONULAR, talepOzet } from './talep-kurallar'
import { musteriAracHazirla } from '../musteriler/musteri-yardim'
import { KONUDAN_ISLEM, randevuAdresi } from '../randevular/randevu-kurallar'
import { teklifAdresi } from '../teklifler/teklif-hesap'
import { erisir } from '../index'

const IZGARA = 'md:grid-cols-[7.5rem_minmax(0,1.1fr)_minmax(0,1.5fr)_7rem_8.5rem]'

export default function Talepler() {
  const { sorgu } = useRota()
  const [durum, setDurum] = useState(sorgu.get('d') || 'acik')
  const [ara, setAra] = useState('')
  const [yeni, setYeni] = useState(false)
  const acikId = sorgu.get('ac')

  const hepsi = useListe('talepler', { limit: 1000, ara: { metin: ara, alanlar: ['ad', 'telefon', 'plaka', 'kod'] } })
  const liste = hepsi.veri ?? []
  const say = (f) => liste.filter(f).length
  const cipler = [
    { id: 'acik', ad: 'Açık', sayi: say((t) => ['yeni', 'ulasildi', 'teklif'].includes(t.durum)) },
    ...Object.entries(DURUMLAR).map(([id, d]) => ({ id, ad: d.ad, sayi: say((t) => t.durum === id) })),
    { id: 'tumu', ad: 'Tümü', sayi: liste.length },
  ]
  const gorunen = liste.filter((t) => (durum === 'tumu' ? true : durum === 'acik' ? ['yeni', 'ulasildi', 'teklif'].includes(t.durum) : t.durum === durum))

  const [parca, dahaFazla] = useParca(gorunen)
  return (
    <>
      <SayfaBaslik baslik="Talepler" sag={<Dugme tur="ana" ikon="arti" onClick={() => setYeni(true)}>Talep ekle</Dugme>} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Cipler secenekler={cipler} deger={durum} onSec={setDurum} />
        <Arama deger={ara} onDegis={setAra} yer="Ad, telefon, plaka, kod" />
      </div>
      <Kart govde="">
        {hepsi.hata ? (
          <div className="p-5"><HataKutusu metin={hepsi.hata} /></div>
        ) : hepsi.yukleniyor ? (
          <Yukleniyor />
        ) : gorunen.length ? (
          <>
            <ListeBaslik izgara={IZGARA} sutunlar={['Geldi', 'Kişi', 'Talep', 'Kaynak', 'Durum']} />
            <Liste>
              {parca.map((t) => (
                <ListeSatir key={t.id} izgara={IZGARA} secili={t.id === acikId} onClick={() => git(`/talepler?ac=${t.id}`)}>
                  <span className="text-[12.5px] text-soluk">{goreli(t.olusturma)}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{t.ad}</span>
                    <span className="tnum block text-[12.5px] text-soluk">{telefonGoster(t.telefon)}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate">{KONULAR[t.konu]}{t.plaka && <span className="tnum text-[12.5px] text-soluk"> · {t.plaka}</span>}</span>
                    <span className="block truncate text-[12.5px] text-soluk">{talepOzet(t) || t.mesaj}</span>
                  </span>
                  <span className="hidden text-[13px] text-yazi-2 md:block">{KAYNAKLAR[t.kaynak]}</span>
                  <span className="md:text-left">
                    <Rozet ton={DURUMLAR[t.durum].ton}>{DURUMLAR[t.durum].ad}</Rozet>
                  </span>
                </ListeSatir>
              ))}
            </Liste>
            {dahaFazla}
          </>
        ) : (
          <Bos baslik={ara ? 'Aramaya uyan talep yok' : 'Bu durumda talep yok'} />
        )}
      </Kart>

      <TalepPenceresi id={acikId} kapat={() => git('/talepler')} />
      <YeniTalep acik={yeni} kapat={() => setYeni(false)} />
    </>
  )
}

function TalepPenceresi({ id, kapat }) {
  const { veri, firma, kullanici } = useOturum()
  const { veri: t, hata } = useKayit('talepler', id)
  const [durum, setDurum] = useState(null)
  const [not, setNot] = useState('')
  const [bekle, setBekle] = useState(false)
  useEffect(() => {
    if (t) {
      setDurum(t.durum)
      setNot(t.sonuc_notu ?? '')
    }
  }, [t])

  const kaydet = async (alanlar) => {
    setBekle(true)
    try {
      await veri.guncelle('talepler', t.id, { ...alanlar, ...(t.atanan ? {} : { atanan: kullanici.id }) })
      bildir('Talep güncellendi')
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    } finally {
      setBekle(false)
    }
  }
  const musteriOlustur = async () => {
    setBekle(true)
    try {
      const { musteri_id } = await musteriAracHazirla(veri, { plaka: t.plaka, ad: t.ad, telefon: t.telefon })
      await veri.guncelle('talepler', t.id, { musteri_id })
      bildir('Müşteri kartı hazır', { eylem: <Bag to={`/musteriler/${musteri_id}`} className="font-medium underline underline-offset-4">Aç</Bag> })
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    } finally {
      setBekle(false)
    }
  }

  const ozet = t ? talepOzet(t) : ''
  const wa = t ? waLink(t.telefon, `Merhaba ${t.ad}, ben ${kullanici.ad.split(' ')[0]}, ${denEki(firma.ad)}. ${ozet ? `${ozet} için ` : ''}talebinizi aldık.`) : '#'
  const degisti = t && (durum !== t.durum || not !== (t.sonuc_notu ?? ''))

  return (
    <Pencere
      acik={!!id}
      kapat={kapat}
      baslik={t?.ad ?? 'Talep'}
      ust={t && `${t.kod} · ${KAYNAKLAR[t.kaynak]} · ${tarihSaat(t.olusturma)}`}
      alt={t && <Dugme tur="ana" disabled={!degisti || bekle} onClick={() => kaydet({ durum, sonuc_notu: not.trim() || null })}>Kaydet</Dugme>}
    >
      {hata && <HataKutusu metin={hata} />}
      {t && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            <Dugme as="a" href={telLink(t.telefon)} ikon="telefon"><span>Ara · <span className="tnum">{telefonGoster(t.telefon)}</span></span></Dugme>
            <Dugme as="a" href={wa} target="_blank" rel="noopener noreferrer" ikon="whatsapp">WhatsApp</Dugme>
            {erisir('teklifler', kullanici.rol) && (
              <Dugme as={Bag} to={teklifAdresi({ ad: t.ad, telefon: t.telefon, plaka: t.plaka, talep: t.id, kalemler: talepKalemi(t) })} ikon="belge">Teklif hazırla</Dugme>
            )}
            {erisir('randevular', kullanici.rol) && (
              <Dugme as={Bag} to={randevuAdresi({ ad: t.ad, telefon: t.telefon, plaka: t.plaka, islemler: [KONUDAN_ISLEM[t.konu] ?? 'diger'], ilgili: { tablo: 'talepler', id: t.id, kod: t.kod } })} ikon="takvim">Randevu ver</Dugme>
            )}
          </div>
          <Bilgiler
            satirlar={[
              ['Konu', KONULAR[t.konu]],
              ['Ayrıntı', ozet || null],
              ['Plaka', t.plaka ? <span className="tnum">{t.plaka}</span> : null],
              ['Mesaj', t.mesaj],
              ['Müşteri kartı', t.musteri_id ? <Bag to={`/musteriler/${t.musteri_id}`} className="underline underline-offset-4">Kartı aç</Bag> : <button type="button" onClick={musteriOlustur} disabled={bekle} className="underline underline-offset-4">Müşteri kaydı oluştur</button>],
            ]}
          />
          <Secenek etiket="Durum" secenekler={Object.entries(DURUMLAR).map(([k, d]) => [k, d.ad])} deger={durum} onSec={setDurum} />
          <Alan etiket="Not" ipucu="Verilen fiyat, sonuç ya da kaybedilme nedeni.">
            <textarea className="girdi" rows={3} value={not} onChange={(e) => setNot(e.target.value)} />
          </Alan>
        </div>
      )}
    </Pencere>
  )
}

/** Talepten teklife ilk kalem: "4 · 205/55 R16 kış lastiği" */
function talepKalemi(t) {
  const a = t.ayrinti ?? {}
  if (t.konu === 'lastik' && a.ebat) return [{ adet: a.adet ?? 4, ad: [a.marka, a.ebat, a.mevsim?.toLocaleLowerCase('tr'), 'lastik'].filter(Boolean).join(' ') }]
  if (t.konu === 'aku') return [{ adet: 1, ad: `Akü${a.arac ? ` (${a.arac})` : ''}` }]
  if (a.islem) return [{ adet: 1, ad: a.islem }]
  return []
}

const BOS_TALEP = { kaynak: 'telefon', konu: 'lastik', ad: '', telefon: '', plaka: '', ebat: '', adet: '4', mevsim: 'Kış', arac: '', islem: '', mesaj: '' }

function YeniTalep({ acik, kapat }) {
  const { veri, kullanici } = useOturum()
  const [f, setF] = useState(BOS_TALEP)
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const d = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }))
  const tel = telefonTemizle(f.telefon)
  const plaka = f.plaka ? plakaDuzelt(f.plaka) : null
  const gecerli = f.ad.trim().length >= 2 && tel && (!f.plaka || plaka)
  const ayrinti = useMemo(
    () =>
      ({
        lastik: { ebat: f.ebat.trim() || undefined, adet: +f.adet || undefined, mevsim: f.mevsim },
        aku: { arac: f.arac.trim() || undefined },
      })[f.konu] ?? { islem: f.islem.trim() || undefined, arac: f.arac.trim() || undefined },
    [f],
  )

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const k = await veri.ekle('talepler', { kaynak: f.kaynak, konu: f.konu, ad: f.ad.trim(), telefon: tel, plaka, ayrinti: JSON.parse(JSON.stringify(ayrinti)), mesaj: f.mesaj.trim() || null, atanan: kullanici.id })
      bildir(`${k.kod} eklendi`)
      setF(BOS_TALEP)
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
    } finally {
      setBekle(false)
    }
  }

  return (
    <Pencere
      acik={acik}
      kapat={kapat}
      baslik="Talep ekle"
      alt={
        <>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme>
        </>
      }
    >
      <div className="space-y-5">
        {hata && <HataKutusu metin={hata} />}
        <Secenek etiket="Nereden geldi" secenekler={[['telefon', 'Telefon'], ['whatsapp', 'WhatsApp'], ['tezgah', 'Tezgâh']]} deger={f.kaynak} onSec={d('kaynak')} />
        <Secenek etiket="Konu" secenekler={Object.entries(KONULAR)} deger={f.konu} onSec={d('konu')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Ad soyad" zorunlu>
            <input className="girdi" value={f.ad} onChange={d('ad')} />
          </Alan>
          <Alan etiket="Telefon" zorunlu hata={f.telefon && !tel ? 'Telefon 10 haneli olmalı' : null}>
            <input className="girdi tnum" inputMode="tel" value={f.telefon} onChange={d('telefon')} placeholder="0532 111 22 33" />
          </Alan>
          <Alan etiket="Plaka" hata={f.plaka && !plaka ? 'Plaka biçimi: 35 ABC 123' : null}>
            <input className="girdi tnum uppercase" value={f.plaka} onChange={d('plaka')} placeholder="35 ABC 123" />
          </Alan>
          {f.konu === 'lastik' ? (
            <Alan etiket="Ebat">
              <input className="girdi tnum" value={f.ebat} onChange={d('ebat')} placeholder="205/55 R16" />
            </Alan>
          ) : f.konu === 'aku' ? (
            <Alan etiket="Araç">
              <input className="girdi" value={f.arac} onChange={d('arac')} placeholder="Marka model yıl" />
            </Alan>
          ) : (
            <Alan etiket="İşlem">
              <input className="girdi" value={f.islem} onChange={d('islem')} />
            </Alan>
          )}
        </div>
        {f.konu === 'lastik' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Secenek etiket="Adet" secenekler={[['1', '1'], ['2', '2'], ['4', '4']]} deger={f.adet} onSec={d('adet')} />
            <Secenek etiket="Mevsim" secenekler={[['Yaz', 'Yaz'], ['Kış', 'Kış'], ['Dört mevsim', 'Dört mevsim']]} deger={f.mevsim} onSec={d('mevsim')} />
          </div>
        )}
        <Alan etiket="Not">
          <textarea className="girdi" rows={3} value={f.mesaj} onChange={d('mesaj')} />
        </Alan>
      </div>
    </Pencere>
  )
}
