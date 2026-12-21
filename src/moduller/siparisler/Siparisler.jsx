/* ==========================================================================
   Siparişler: stokta olmayan ürün müşteri için tedarikçiden istenir.
   Bekleniyor → Geldi (müşteriye haber verilir, randevu ayarlanır) → Teslim edildi.
   Beklenen tarih geçerse ya da 10 iş gününü aşarsa (Pazar hariç) gecikmiş görünür.
   ========================================================================== */

import { useEffect, useMemo, useState } from 'react'
import { useOturum, useListe, useKayit } from '../../lib/oturum'
import { Bag, git, useRota } from '../../lib/rota'
import { goreli, gunISO, hataMetni, para, sayi, sayiOku, tarih, tarihKisa, tarihSaat, telefonGoster, telLink, waLink } from '../../lib/bicim'
import { Alan, Arama, Bilgiler, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Yukleniyor, bildir } from '../../ui/parcalar'
import { Liste, ListeBaslik, ListeSatir, useParca } from '../../ui/Liste'
import Ikon from '../../ui/Ikon'
import { AracMusteriAlanlari, musteriAracHazirla, useAracMusteri } from '../musteriler/musteri-yardim'
import { randevuAdresi } from '../randevular/randevu-kurallar'
import { erisir } from '../index'
import { DURUMLAR, GECIKME_IS_GUNU, gecikti, geldiMesaji, isGunu, isGunuEkle, kalemOzet, siparisIslem } from './siparis-kurallar'

const IZGARA = 'md:grid-cols-[7.5rem_minmax(0,1.1fr)_minmax(0,1.6fr)_7.5rem_8.5rem]'

export default function Siparisler() {
  const { sorgu } = useRota()
  const bugun = gunISO()
  const [durum, setDurum] = useState(sorgu.get('d') || 'acik')
  const [ara, setAra] = useState('')
  const [duzenle, setDuzenle] = useState(() => (sorgu.get('yeni') === '1' ? { teklif: sorgu.get('teklif') } : null))
  const acikId = sorgu.get('ac')
  const l = useListe('siparisler', { limit: 3000, ara: { metin: ara, alanlar: ['ad', 'telefon', 'plaka', 'kod', 'tedarikci'] } })
  const liste = l.veri ?? []
  const bekleyen = liste.filter((s) => s.durum === 'bekliyor')
  const geciken = bekleyen.filter((s) => gecikti(s, bugun))
  const gelen = liste.filter((s) => s.durum === 'geldi')
  const FILTRE = {
    acik: (s) => ['bekliyor', 'geldi'].includes(s.durum),
    gecikmis: (s) => gecikti(s, bugun),
    bekliyor: (s) => s.durum === 'bekliyor',
    geldi: (s) => s.durum === 'geldi',
    teslim: (s) => s.durum === 'teslim',
    iptal: (s) => s.durum === 'iptal',
    tumu: () => true,
  }
  const cipler = [
    { id: 'acik', ad: 'Açık', sayi: liste.filter(FILTRE.acik).length },
    { id: 'gecikmis', ad: 'Gecikmiş', sayi: geciken.length },
    { id: 'bekliyor', ad: 'Bekleniyor', sayi: bekleyen.length },
    { id: 'geldi', ad: 'Geldi', sayi: gelen.length },
    { id: 'teslim', ad: 'Teslim edildi' },
    { id: 'iptal', ad: 'İptal' },
    { id: 'tumu', ad: 'Tümü' },
  ]
  const gorunen = liste.filter(FILTRE[durum] ?? FILTRE.acik).sort((a, b) => {
    const g = Number(gecikti(b, bugun)) - Number(gecikti(a, bugun))
    return g || (a.siparis_tarihi < b.siparis_tarihi ? 1 : -1)
  })
  const kapatDuzenle = () => {
    setDuzenle(null)
    if (sorgu.get('yeni')) git('/siparisler', { degistir: true })
  }

  const [parca, dahaFazla] = useParca(gorunen)
  return (
    <>
      <SayfaBaslik
        baslik="Siparişler"
        alt={l.veri ? `${bekleyen.length} sipariş bekleniyor${geciken.length ? `, ${geciken.length} gecikmiş` : ''} · ${gelen.length} ürün geldi, teslim bekliyor` : null}
        sag={<Dugme tur="ana" ikon="arti" onClick={() => setDuzenle({})}>Sipariş ekle</Dugme>}
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Cipler secenekler={cipler} deger={durum} onSec={setDurum} />
        <Arama deger={ara} onDegis={setAra} yer="Ad, telefon, plaka, tedarikçi" />
      </div>
      <Kart govde="">
        {l.hata ? (
          <div className="p-5"><HataKutusu metin={l.hata} /></div>
        ) : l.yukleniyor ? (
          <Yukleniyor />
        ) : gorunen.length ? (
          <>
            <ListeBaslik izgara={IZGARA} sutunlar={['Sipariş', 'Müşteri', 'Ürünler', 'Beklenen', 'Durum']} />
            <Liste>
              {parca.map((s) => {
                const gec = gecikti(s, bugun)
                return (
                  <ListeSatir key={s.id} izgara={IZGARA} secili={s.id === acikId} onClick={() => git(`/siparisler?ac=${s.id}`)}>
                    <span className="flex items-baseline gap-2 text-[12.5px] text-soluk md:block">
                      <span className="md:block">{tarih(s.siparis_tarihi)}</span>
                      <span className="tnum text-[11.5px]">{s.kod}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{s.ad}</span>
                      <span className="tnum block text-[12.5px] text-soluk">{telefonGoster(s.telefon)}{s.plaka && <span className="tnum"> · {s.plaka}</span>}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] text-yazi-2">{kalemOzet(s.kalemler)}</span>
                      {s.tedarikci && <span className="block truncate text-[12.5px] text-soluk">{s.tedarikci}</span>}
                    </span>
                    <span className={`text-[13px] ${gec ? 'font-medium text-kotu' : 'text-yazi-2'}`}>
                      {s.durum === 'bekliyor' ? (s.beklenen_tarih ? tarihKisa(s.beklenen_tarih) : `${isGunu(s.siparis_tarihi, bugun)}. iş günü`) : s.durum === 'geldi' ? `Geldi ${tarihKisa(s.gelis_tarihi)}` : ''}
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      <Rozet ton={DURUMLAR[s.durum].ton}>{DURUMLAR[s.durum].ad}</Rozet>
                      {gec && <Rozet ton="kotu">Gecikti</Rozet>}
                      {s.durum === 'geldi' && !s.bildirim_tarihi && <Rozet ton="koyu">Haber verilmedi</Rozet>}
                    </span>
                  </ListeSatir>
                )
              })}
            </Liste>
            {dahaFazla}
          </>
        ) : (
          <Bos baslik={ara ? 'Aramaya uyan sipariş yok' : 'Bu durumda sipariş yok'} metin={durum === 'acik' && !ara ? 'Stokta olmayan bir ürün müşteri için istendiğinde buraya yazın; gelince müşteriye haber verip randevu ayarlarsınız.' : null} />
        )}
      </Kart>
      <SiparisPenceresi id={acikId} kapat={() => git('/siparisler')} duzenle={(kayit) => setDuzenle({ kayit })} />
      {duzenle && <SiparisDuzenle kayit={duzenle.kayit} teklifId={duzenle.teklif} kapat={kapatDuzenle} />}
    </>
  )
}

const bosKalem = () => ({ ad: '', adet: '1' })

function SiparisDuzenle({ kayit, teklifId, kapat }) {
  const { veri, kullanici } = useOturum()
  const teklif = useKayit('teklifler', teklifId || null)
  const t = teklifId ? teklif.veri : null
  const onceki = useListe('siparisler', { sirala: null, limit: 3000 })
  const tedarikciler = useMemo(() => [...new Set((onceki.veri ?? []).map((s) => s.tedarikci).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')), [onceki.veri])
  const bugun = gunISO()
  const [hazir, setHazir] = useState(!teklifId)
  const am = useAracMusteri({ plaka: kayit?.plaka, ad: kayit?.ad, telefon: kayit?.telefon }, { plakaZorunlu: false, telefonZorunlu: true })
  const [kalemler, setKalemler] = useState(() => (kayit ? kayit.kalemler.map((k) => ({ ad: k.ad, adet: String(k.adet).replace('.', ',') })) : [bosKalem()]))
  const [tedarikci, setTedarikci] = useState(kayit?.tedarikci ?? '')
  const [siparisTarihi, setSiparisTarihi] = useState(kayit?.siparis_tarihi ?? bugun)
  const [beklenen, setBeklenen] = useState(kayit?.beklenen_tarih ?? isGunuEkle(bugun, 3))
  const [kapora, setKapora] = useState(kayit?.kapora ? sayi(kayit.kapora, 2) : '')
  const [notlar, setNotlar] = useState(kayit?.notlar ?? '')
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)

  // Tekliften açıldıysa: müşteri ve kalemler tekliften gelir (işçilik ve hizmet satırları hariç)
  useEffect(() => {
    if (!t || hazir) return
    am.setD((x) => ({ ...x, plakaGirdi: t.plaka ?? '', ad: t.ad, telefonGirdi: t.telefon ? telefonGoster(t.telefon) : '' }))
    const urun = t.kalemler.filter((k) => !/işçilik|montaj|balans|ön düzen|rot|sökme|takma/i.test(k.ad))
    setKalemler((urun.length ? urun : t.kalemler).map((k) => ({ ad: k.ad, adet: String(k.adet).replace('.', ',') })))
    setHazir(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, hazir])
  useEffect(() => {
    if (t?.plaka && hazir) am.ara()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hazir])

  const dolu = kalemler.filter((k) => k.ad.trim())
  const kalemHatasi = dolu.some((k) => !(sayiOku(k.adet) > 0))
  const kaporaSayi = kapora.trim() ? sayiOku(kapora) : null
  const tarihHatasi = beklenen && beklenen < siparisTarihi ? 'Beklenen tarih siparişten önce olamaz.' : null
  const gecerli = am.gecerli && dolu.length > 0 && !kalemHatasi && !tarihHatasi && siparisTarihi && (kapora.trim() === '' || (kaporaSayi != null && kaporaSayi >= 0))

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const { musteri_id, arac_id } = await musteriAracHazirla(veri, am.deger)
      const alanlar = {
        ad: am.deger.ad, telefon: am.deger.telefon, plaka: am.deger.plaka, musteri_id, arac_id,
        kalemler: dolu.map((k) => ({ ad: k.ad.trim(), adet: sayiOku(k.adet) })),
        tedarikci: tedarikci.trim() || null, siparis_tarihi: siparisTarihi, beklenen_tarih: beklenen || null,
        kapora: kaporaSayi || null, notlar: notlar.trim() || null,
      }
      let k
      if (kayit) {
        k = await veri.guncelle('siparisler', kayit.id, alanlar)
        bildir(`${k.kod} güncellendi`)
      } else {
        k = await veri.ekle('siparisler', { ...alanlar, durum: 'bekliyor', teklif_id: t?.id ?? null, olusturan: kullanici.id })
        bildir(`${k.kod} kaydedildi`)
      }
      kapat()
      git(`/siparisler?ac=${k.id}`)
    } catch (e) {
      setHata(hataMetni(e))
    } finally {
      setBekle(false)
    }
  }

  return (
    <Pencere
      acik
      kapat={kapat}
      baslik={kayit ? `${kayit.kod} · düzenle` : 'Sipariş ekle'}
      ust={t ? `${t.kod} teklifinden` : null}
      alt={
        <>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle || !hazir} onClick={kaydet}>Kaydet</Dugme>
        </>
      }
    >
      <div className="space-y-7">
        {hata && <HataKutusu metin={hata} />}
        {teklif.hata && teklifId && <HataKutusu metin={teklif.hata} />}
        <section className="space-y-4">
          <h3 className="text-[13.5px] font-semibold">Müşteri</h3>
          <AracMusteriAlanlari am={am} />
        </section>
        <section className="space-y-3">
          <h3 className="text-[13.5px] font-semibold">Ürünler</h3>
          <ul className="space-y-2">
            {kalemler.map((k, i) => (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_5rem_2.25rem] items-center gap-2">
                <input className="girdi" value={k.ad} onChange={(e) => setKalemler((ks) => ks.map((x, j) => (j === i ? { ...x, ad: e.target.value } : x)))} placeholder="Ör. 225/45 R17 kış lastiği" aria-label={`${i + 1}. ürün`} />
                <input className="girdi tnum text-right" inputMode="decimal" value={k.adet} onChange={(e) => setKalemler((ks) => ks.map((x, j) => (j === i ? { ...x, adet: e.target.value } : x)))} aria-label={`${i + 1}. ürün adedi`} />
                <button type="button" onClick={() => setKalemler((ks) => (ks.length > 1 ? ks.filter((_, j) => j !== i) : [bosKalem()]))} className="grid size-9 place-items-center rounded-lg text-soluk hover:bg-yuzey-2 hover:text-kotu" aria-label={`${i + 1}. ürünü sil`}>
                  <Ikon ad="cop" />
                </button>
              </li>
            ))}
          </ul>
          <Dugme boyut="kucuk" ikon="arti" onClick={() => setKalemler((ks) => [...ks, bosKalem()])}>Ürün ekle</Dugme>
          {kalemHatasi && <p className="text-[12.5px] text-kotu">Adet sıfırdan büyük olmalı.</p>}
        </section>
        <section className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Tedarikçi" className="sm:col-span-2">
            <input className="girdi" list="tedarikciler" value={tedarikci} onChange={(e) => setTedarikci(e.target.value)} maxLength={120} placeholder="Siparişin verildiği yer" />
          </Alan>
          <datalist id="tedarikciler">{tedarikciler.map((x) => <option key={x} value={x} />)}</datalist>
          <Alan etiket="Sipariş tarihi" zorunlu>
            <input type="date" className="girdi" value={siparisTarihi} onChange={(e) => setSiparisTarihi(e.target.value)} />
          </Alan>
          <Alan etiket="Beklenen geliş" hata={tarihHatasi} ipucu={`Boş bırakılırsa ${GECIKME_IS_GUNU} iş gününde gecikmiş sayılır.`}>
            <input type="date" className="girdi" value={beklenen ?? ''} onChange={(e) => setBeklenen(e.target.value)} />
          </Alan>
          <Alan etiket="Alınan kapora" ipucu="₺, isteğe bağlı">
            <input className="girdi tnum" inputMode="decimal" value={kapora} onChange={(e) => setKapora(e.target.value)} placeholder="0,00" />
          </Alan>
          <Alan etiket="Not" className="sm:col-span-2">
            <textarea className="girdi" rows={2} maxLength={1000} value={notlar} onChange={(e) => setNotlar(e.target.value)} placeholder="Ör. Müşteri aynı gün montaj istiyor." />
          </Alan>
        </section>
      </div>
    </Pencere>
  )
}

function SiparisPenceresi({ id, kapat, duzenle }) {
  const { veri, firma, kullanici } = useOturum()
  const { veri: s, hata } = useKayit('siparisler', id)
  const [bekle, setBekle] = useState(false)
  const bugun = gunISO()
  const guncelle = async (alanlar, mesaj) => {
    setBekle(true)
    try {
      await veri.guncelle('siparisler', s.id, alanlar)
      if (mesaj) bildir(mesaj)
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    } finally {
      setBekle(false)
    }
  }
  const sil = async () => {
    if (!confirm(`${s.kod} silinsin mi? Bu işlem geri alınamaz.`)) return
    try {
      await veri.sil('siparisler', s.id)
      bildir(`${s.kod} silindi`)
      kapat()
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    }
  }
  const randevuGorur = erisir('randevular', kullanici.rol)
  const gec = s && gecikti(s, bugun)
  const randevu = s && randevuAdresi({ ad: s.ad, telefon: s.telefon, plaka: s.plaka, islemler: siparisIslem(s.kalemler), ilgili: { tablo: 'siparisler', id: s.id, kod: s.kod } })

  return (
    <Pencere
      acik={!!id}
      kapat={kapat}
      baslik={s ? s.ad : 'Sipariş'}
      ust={s && `${s.kod} · ${tarih(s.siparis_tarihi)}`}
      alt={
        s && (
          <>
            {kullanici.rol === 'yonetici' && <Dugme tur="tehlike" ikon="cop" onClick={sil} className="mr-auto">Sil</Dugme>}
            <Dugme ikon="kalem" onClick={() => duzenle(s)}>Düzenle</Dugme>
          </>
        )
      }
    >
      {hata && <HataKutusu metin={hata} />}
      {s && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Rozet ton={DURUMLAR[s.durum].ton}>{DURUMLAR[s.durum].ad}</Rozet>
            {gec && <Rozet ton="kotu">Gecikti</Rozet>}
            {s.durum === 'bekliyor' && <span className="text-[12.5px] text-soluk">{isGunu(s.siparis_tarihi, bugun)}. iş günü</span>}
          </div>

          <ul className="divide-y divide-cizgi rounded-xl border border-cizgi">
            {s.kalemler.map((k, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 px-4 py-2.5 text-[13.5px]">
                <span className="min-w-0">{k.ad}</span>
                <span className="tnum shrink-0 text-soluk">{sayi(k.adet)} adet</span>
              </li>
            ))}
          </ul>

          {s.durum === 'bekliyor' && (
            <div className="flex flex-wrap gap-2">
              <Dugme tur="ana" ikon="onay" disabled={bekle} onClick={() => guncelle({ durum: 'geldi', gelis_tarihi: bugun }, `${s.kod} geldi olarak işaretlendi`)}>Ürün geldi</Dugme>
              <Dugme tur="tehlike" disabled={bekle} onClick={() => confirm(`${s.kod} iptal edilsin mi?`) && guncelle({ durum: 'iptal' }, `${s.kod} iptal edildi`)}>İptal et</Dugme>
            </div>
          )}
          {s.durum === 'geldi' && (
            <section className="space-y-3 rounded-xl bg-yuzey-2 p-4">
              <p className="text-[13.5px]">
                <span className="font-medium">Ürün {tarih(s.gelis_tarihi)} geldi.</span>{' '}
                {s.bildirim_tarihi ? <span className="text-soluk">Müşteriye {goreli(s.bildirim_tarihi)} haber verildi.</span> : <span className="text-soluk">Müşteriye haber verin.</span>}
              </p>
              <div className="flex flex-wrap gap-2">
                {s.telefon && (
                  <Dugme as="a" href={waLink(s.telefon, geldiMesaji(s, firma, kullanici.ad))} target="_blank" rel="noopener noreferrer" ikon="whatsapp" tur={s.bildirim_tarihi ? 'cizgi' : 'ana'} onClick={() => !s.bildirim_tarihi && guncelle({ bildirim_tarihi: new Date().toISOString() })}>
                    Haber ver
                  </Dugme>
                )}
                {s.telefon && <Dugme as="a" href={telLink(s.telefon)} ikon="telefon" onClick={() => !s.bildirim_tarihi && guncelle({ bildirim_tarihi: new Date().toISOString() })}>Ara</Dugme>}
                {randevuGorur && <Dugme as={Bag} to={randevu} ikon="takvim">Randevu ver</Dugme>}
                <Dugme disabled={bekle} onClick={() => guncelle({ durum: 'teslim', teslim_tarihi: bugun }, `${s.kod} teslim edildi`)}>Teslim edildi</Dugme>
              </div>
            </section>
          )}

          <Bilgiler
            satirlar={[
              ['Telefon', s.telefon ? <a href={telLink(s.telefon)} className="tnum underline underline-offset-4">{telefonGoster(s.telefon)}</a> : null],
              ['Plaka', s.plaka ? <span className="tnum">{s.plaka}</span> : null],
              ['Tedarikçi', s.tedarikci],
              ['Beklenen geliş', s.beklenen_tarih ? tarih(s.beklenen_tarih) : null],
              ['Geliş', s.gelis_tarihi ? tarih(s.gelis_tarihi) : undefined],
              ['Teslim', s.teslim_tarihi ? tarih(s.teslim_tarihi) : undefined],
              ['Kapora', s.kapora ? para(s.kapora) : null],
              ['Not', s.notlar],
              ['Teklif', s.teklif_id ? <Bag to={`/teklifler?ac=${s.teklif_id}`} className="underline underline-offset-4">Teklifi aç</Bag> : undefined],
              ['Müşteri kartı', s.musteri_id ? <Bag to={`/musteriler/${s.musteri_id}`} className="underline underline-offset-4">Kartı aç</Bag> : null],
              ['Kaydedildi', tarihSaat(s.olusturma)],
            ]}
          />
          {['teslim', 'iptal'].includes(s.durum) && (
            <button type="button" className="text-[12.5px] text-soluk underline underline-offset-4 hover:text-yazi" onClick={() => guncelle(s.durum === 'teslim' ? { durum: 'geldi', teslim_tarihi: null } : { durum: 'bekliyor' }, `${s.kod} geri alındı`)}>
              {s.durum === 'teslim' ? 'Teslimi geri al' : 'İptali geri al'}
            </button>
          )}
          {s.durum === 'geldi' && (
            <button type="button" className="block text-[12.5px] text-soluk underline underline-offset-4 hover:text-yazi" onClick={() => guncelle({ durum: 'bekliyor', gelis_tarihi: null, bildirim_tarihi: null }, `${s.kod} bekleniyor olarak geri alındı`)}>
              Gelmedi, geri al
            </button>
          )}
        </div>
      )}
    </Pencere>
  )
}
