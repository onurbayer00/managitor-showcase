import { useEffect, useState } from 'react'
import { useOturum, useListe, useKayit } from '../../lib/oturum'
import { Bag, git } from '../../lib/rota'
import { goreli, hataMetni, para, plakaDuzelt, tarih, telefonGoster, telefonTemizle, telLink, waLink } from '../../lib/bicim'
import { Alan, Arama, Bilgiler, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { Liste, ListeBaslik, ListeSatir, useParca } from '../../ui/Liste'
import Ikon from '../../ui/Ikon'
import { SONUCLAR } from '../aku/aku-kurallar'
import { DURUMLAR, KONULAR, talepOzet } from '../talepler/talep-kurallar'
import { MEVSIM } from '../lastik-oteli/LastikOteli'
import { DURUMLAR as RANDEVU_DURUM, islemMetni, randevuAdresi } from '../randevular/randevu-kurallar'
import { DURUMLAR as TEKLIF_DURUM, ozet as teklifOzet, teklifAdresi } from '../teklifler/teklif-hesap'
import { KONULAR as ARAMA_KONU, SONUCLAR as ARAMA_SONUC } from '../aranacaklar/aranacak-kurallar'
import { DURUMLAR as SIPARIS_DURUM, kalemOzet } from '../siparisler/siparis-kurallar'
import { SADAKAT_AY, useSadakat } from './sadakat'
import { kalemOzeti } from '../satis/satis-hesap'
import { SERVIS_DURUM } from '../servis/servis-kurallar'
import { tl } from '../../lib/tutar'
import { GORUSME_TURU, GorusmeFormu } from '../crm/Crm'
import { acikMi, erisir } from '../index'

export const TURLER = { bireysel: 'Bireysel', kurumsal: 'Kurumsal', bayi: 'Bayi' }
const IZGARA = 'md:grid-cols-[minmax(0,1.3fr)_9rem_minmax(0,1.2fr)_6.5rem_7rem]'

export default function Musteriler() {
  const [ara, setAra] = useState('')
  const [tur, setTur] = useState('tumu')
  const [yeni, setYeni] = useState(false)
  const m = useListe('musteriler', { limit: 5000, sirala: ['ad', true], ara: { metin: ara, alanlar: ['ad', 'telefon', 'vergi_no', 'mikro_cari_kodu'] } })
  const a = useListe('araclar', { limit: 10000, sirala: null })
  const araclar = (id) => (a.veri ?? []).filter((x) => x.musteri_id === id)
  const { harita: sadakat, liste: seviyeler } = useSadakat()
  const liste = m.veri ?? []
  const cipler = [
    { id: 'tumu', ad: 'Tümü', sayi: liste.length },
    ...Object.entries(TURLER).map(([id, ad]) => ({ id, ad, sayi: liste.filter((x) => x.tur === id).length })),
    ...seviyeler.map((s) => ({ id: s.id, ad: s.ad, sayi: liste.filter((x) => sadakat.get(x.id)?.seviye?.id === s.id).length })),
  ]
  const gorunen = liste.filter((x) => tur === 'tumu' || x.tur === tur || sadakat.get(x.id)?.seviye?.id === tur)

  const [parca, dahaFazla] = useParca(gorunen)
  return (
    <>
      <SayfaBaslik baslik="Müşteriler" sag={<Dugme tur="ana" ikon="arti" onClick={() => setYeni(true)}>Müşteri ekle</Dugme>} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Cipler secenekler={cipler} deger={tur} onSec={setTur} />
        <Arama deger={ara} onDegis={setAra} yer="Ad, telefon, vergi no" />
      </div>
      <Kart govde="">
        {m.hata ? (
          <div className="p-5"><HataKutusu metin={m.hata} /></div>
        ) : m.yukleniyor ? (
          <Yukleniyor />
        ) : gorunen.length ? (
          <>
            <ListeBaslik izgara={IZGARA} sutunlar={['Müşteri', 'Telefon', 'Araçlar', 'Tür', 'Kayıt']} />
            <Liste>
              {parca.map((x) => (
                <ListeSatir key={x.id} izgara={IZGARA} onClick={() => git(`/musteriler/${x.id}`)}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium">{x.ad}</span>
                    {/* Listede yalnız Altın ve Gümüş; Bronz süzgeçte ve müşteri kartında görünür */}
                    {['altin', 'gumus'].includes(sadakat.get(x.id)?.seviye?.id) && <Rozet ton={sadakat.get(x.id).seviye.ton} nokta={false}>{sadakat.get(x.id).seviye.ad}</Rozet>}
                  </span>
                  <span className="tnum text-[13px] text-yazi-2">{telefonGoster(x.telefon)}</span>
                  <span className="truncate tnum text-[12.5px] text-soluk">{araclar(x.id).map((y) => y.plaka).join(' · ') || '—'}</span>
                  <span className="hidden text-[13px] text-yazi-2 md:block">{TURLER[x.tur]}</span>
                  <span className="hidden text-[12.5px] text-soluk md:block">{tarih(x.olusturma)}</span>
                </ListeSatir>
              ))}
            </Liste>
            {dahaFazla}
          </>
        ) : (
          <Bos baslik={ara ? 'Aramaya uyan müşteri yok' : 'Müşteri yok'} />
        )}
      </Kart>
      <MusteriFormu acik={yeni} kapat={() => setYeni(false)} />
    </>
  )
}

export function MusteriFormu({ acik, kapat, kayit }) {
  const { veri } = useOturum()
  const [f, setF] = useState({})
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  useEffect(() => {
    if (acik) {
      setF({ ad: kayit?.ad ?? '', tur: kayit?.tur ?? 'bireysel', telefon: kayit?.telefon ? telefonGoster(kayit.telefon) : '', eposta: kayit?.eposta ?? '', vergi_no: kayit?.vergi_no ?? '', mikro_cari_kodu: kayit?.mikro_cari_kodu ?? '', notlar: kayit?.notlar ?? '' })
      setHata(null)
    }
  }, [acik, kayit])
  const tel = telefonTemizle(f.telefon)
  const gecerli = (f.ad ?? '').trim().length >= 2 && (!f.telefon || tel)
  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const alanlar = { ad: f.ad.trim(), tur: f.tur, telefon: tel, eposta: f.eposta.trim() || null, vergi_no: f.vergi_no.trim() || null, mikro_cari_kodu: f.mikro_cari_kodu.trim() || null, notlar: f.notlar.trim() || null }
      const k = kayit ? await veri.guncelle('musteriler', kayit.id, alanlar) : await veri.ekle('musteriler', alanlar)
      bildir(kayit ? 'Müşteri güncellendi' : 'Müşteri eklendi')
      kapat()
      if (!kayit) git(`/musteriler/${k.id}`)
    } catch (e) {
      setHata(hataMetni(e))
    } finally {
      setBekle(false)
    }
  }
  const d = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }))
  return (
    <Pencere acik={acik} kapat={kapat} baslik={kayit ? 'Müşteriyi düzenle' : 'Müşteri ekle'} alt={<><Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme></>}>
      <div className="space-y-5">
        {hata && <HataKutusu metin={hata} />}
        <Secenek etiket="Tür" secenekler={Object.entries(TURLER)} deger={f.tur} onSec={d('tur')} />
        <Alan etiket={f.tur === 'bireysel' ? 'Ad soyad' : 'Firma adı'} zorunlu>
          <input className="girdi" value={f.ad ?? ''} onChange={d('ad')} />
        </Alan>
        <div className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Telefon" hata={f.telefon && !tel ? 'Telefon 10 haneli olmalı' : null}>
            <input className="girdi tnum" inputMode="tel" value={f.telefon ?? ''} onChange={d('telefon')} placeholder="0532 111 22 33" />
          </Alan>
          <Alan etiket="E-posta">
            <input className="girdi" type="email" value={f.eposta ?? ''} onChange={d('eposta')} />
          </Alan>
          {f.tur !== 'bireysel' && (
            <Alan etiket="Vergi no">
              <input className="girdi tnum" value={f.vergi_no ?? ''} onChange={d('vergi_no')} />
            </Alan>
          )}
          <Alan etiket="Muhasebe cari kodu" ipucu="Cari takipte bu müşteriyle eşleşir.">
            <input className="girdi tnum" value={f.mikro_cari_kodu ?? ''} onChange={d('mikro_cari_kodu')} placeholder="120.01.001" maxLength={40} />
          </Alan>
        </div>
        <Alan etiket="Not">
          <textarea className="girdi" rows={3} value={f.notlar ?? ''} onChange={d('notlar')} />
        </Alan>
      </div>
    </Pencere>
  )
}

function AracFormu({ acik, kapat, musteriId }) {
  const { veri } = useOturum()
  const [f, setF] = useState({ plaka: '', marka: '', model: '', yil: '', lastik_ebadi: '', aku_tipi: '' })
  const [hata, setHata] = useState(null)
  const plaka = plakaDuzelt(f.plaka)
  const d = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const kaydet = async () => {
    setHata(null)
    try {
      await veri.ekle('araclar', { musteri_id: musteriId, plaka, marka: f.marka.trim() || null, model: f.model.trim() || null, yil: f.yil ? +f.yil : null, lastik_ebadi: f.lastik_ebadi.trim().toUpperCase() || null, aku_tipi: f.aku_tipi.trim() || null })
      bildir(`${plaka} eklendi`)
      setF({ plaka: '', marka: '', model: '', yil: '', lastik_ebadi: '', aku_tipi: '' })
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
    }
  }
  return (
    <Pencere acik={acik} kapat={kapat} baslik="Araç ekle" alt={<><Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" disabled={!plaka} onClick={kaydet}>Kaydet</Dugme></>}>
      <div className="space-y-4">
        {hata && <HataKutusu metin={hata} />}
        <Alan etiket="Plaka" zorunlu hata={f.plaka && !plaka ? 'Plaka biçimi: 35 ABC 123' : null}>
          <input className="girdi tnum uppercase" value={f.plaka} onChange={d('plaka')} placeholder="35 ABC 123" />
        </Alan>
        <div className="grid gap-4 sm:grid-cols-3">
          <Alan etiket="Marka"><input className="girdi" value={f.marka} onChange={d('marka')} /></Alan>
          <Alan etiket="Model"><input className="girdi" value={f.model} onChange={d('model')} /></Alan>
          <Alan etiket="Yıl"><input className="girdi tnum" inputMode="numeric" maxLength={4} value={f.yil} onChange={d('yil')} /></Alan>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Lastik ebadı"><input className="girdi uppercase" value={f.lastik_ebadi} onChange={d('lastik_ebadi')} placeholder="205/55 R16" /></Alan>
          <Alan etiket="Akü tipi"><input className="girdi" value={f.aku_tipi} onChange={d('aku_tipi')} placeholder="60 Ah 540 A" /></Alan>
        </div>
      </div>
    </Pencere>
  )
}

const Satir = ({ to, children }) => (to ? <Bag to={to} className="flex items-center gap-4 px-5 py-3 hover:bg-zemin">{children}</Bag> : <div className="flex items-center gap-4 px-5 py-3">{children}</div>)

export function MusteriDetay({ id }) {
  const { kullanici, firma } = useOturum()
  const gor = (modul) => acikMi(firma, modul, kullanici.rol)
  const m = useKayit('musteriler', id)
  const araclar = useListe('araclar', { esit: { musteri_id: id }, sirala: ['olusturma', true] }, [id])
  const testler = useListe(gor('aku') ? 'aku_testleri' : null, { esit: { musteri_id: id }, sirala: ['test_tarihi', false] }, [id])
  const otel = useListe(gor('lastik-oteli') ? 'lastik_oteli' : null, { esit: { musteri_id: id }, sirala: ['giris_tarihi', false] }, [id])
  const talepler = useListe(gor('talepler') ? 'talepler' : null, { esit: { musteri_id: id } }, [id])
  const randevular = useListe(gor('randevular') ? 'randevular' : null, { esit: { musteri_id: id } }, [id])
  const teklifler = useListe(gor('teklifler') ? 'teklifler' : null, { esit: { musteri_id: id } }, [id])
  const aramalar = useListe(gor('aranacaklar') ? 'aramalar' : null, { esit: { musteri_id: id } }, [id])
  const siparisler = useListe(gor('siparisler') ? 'siparisler' : null, { esit: { musteri_id: id } }, [id])
  const sadakat = useSadakat().harita.get(id)
  const satislar = useListe(gor('satislar') ? 'satislar' : null, { esit: { musteri_id: id } }, [id])
  const isler = useListe(gor('servis') ? 'is_emirleri' : null, { esit: { musteri_id: id } }, [id])
  const gorusmeler = useListe(gor('crm') ? 'gorusmeler' : null, { esit: { musteri_id: id } }, [id])
  const [gorusme, setGorusme] = useState(false)
  const [duzenle, setDuzenle] = useState(false)
  const [aracEkle, setAracEkle] = useState(false)

  if (m.yukleniyor) return <Yukleniyor />
  if (m.hata) return <HataKutusu metin={m.hata} />
  const x = m.veri

  const gecmis = [
    ...(satislar.veri ?? []).filter((s) => !s.is_emri_id).map((s) => ({ id: s.id, tarih: s.olusturma, to: `/satislar?ac=${s.id}&gun=${s.tarih}`, tur: `Satış · ${s.kod}`, metin: `${kalemOzeti(s.kalemler)} · ${para(s.toplam)}`, rozet: s.iptal ? <Rozet ton="kotu">İptal</Rozet> : null })),
    ...(isler.veri ?? []).map((e) => ({ id: e.id, tarih: e.olusturma, to: `/servis?ac=${e.id}`, tur: `Servis · ${e.kod}`, metin: `${e.sikayet}${e.toplam > 0 ? ` · ${para(e.toplam)}` : ''}`, rozet: <Rozet ton={SERVIS_DURUM[e.durum].ton}>{SERVIS_DURUM[e.durum].ad}</Rozet> })),
    ...(gorusmeler.veri ?? []).map((g) => ({ id: g.id, tarih: g.olusturma, tur: `Görüşme · ${GORUSME_TURU[g.tur]}`, metin: g.metin, rozet: null })),
    ...(erisir('aku', kullanici.rol) ? (testler.veri ?? []).map((t) => ({ id: t.id, tarih: t.test_tarihi, to: `/aku?ac=${t.id}`, tur: 'Akü testi', metin: `${t.plaka} · ${t.aku_marka}${t.aku_model ? ` ${t.aku_model}` : ''}`, rozet: <Rozet ton={SONUCLAR[t.sonuc].ton}>{SONUCLAR[t.sonuc].ad}</Rozet> })) : []),
    ...(erisir('lastik-oteli', kullanici.rol) ? (otel.veri ?? []).map((o) => ({ id: o.id, tarih: o.giris_tarihi, to: `/lastik-oteli?ac=${o.id}`, tur: 'Lastik oteli', metin: `${o.kod} · ${o.adet} adet ${o.ebat} · ${MEVSIM[o.mevsim]}`, rozet: <Rozet ton={o.durum === 'depoda' ? 'koyu' : 'cizgi'}>{o.durum === 'depoda' ? 'Depoda' : 'Teslim edildi'}</Rozet> })) : []),
    ...(erisir('talepler', kullanici.rol) ? (talepler.veri ?? []).map((t) => ({ id: t.id, tarih: t.olusturma, to: `/talepler?ac=${t.id}`, tur: 'Talep', metin: `${KONULAR[t.konu]}${talepOzet(t) ? ` · ${talepOzet(t)}` : ''}`, rozet: <Rozet ton={DURUMLAR[t.durum].ton}>{DURUMLAR[t.durum].ad}</Rozet> })) : []),
    ...(randevular.veri ?? []).map((r) => ({ id: r.id, tarih: `${r.tarih}T${r.saat}:00`, to: `/randevular?ac=${r.id}&gun=${r.tarih}`, tur: `Randevu · ${r.saat}`, metin: `${islemMetni(r.islemler)}${r.plaka ? ` · ${r.plaka}` : ''}`, rozet: <Rozet ton={RANDEVU_DURUM[r.durum].ton}>{RANDEVU_DURUM[r.durum].ad}</Rozet> })),
    ...(teklifler.veri ?? []).map((t) => ({ id: t.id, tarih: t.olusturma, to: `/teklifler?ac=${t.id}`, tur: `Teklif · ${t.kod}`, metin: `${teklifOzet(t.kalemler)} · ${para(t.toplam)}`, rozet: <Rozet ton={TEKLIF_DURUM[t.durum].ton}>{TEKLIF_DURUM[t.durum].ad}</Rozet> })),
    ...(siparisler.veri ?? []).map((s) => ({ id: s.id, tarih: s.siparis_tarihi, to: `/siparisler?ac=${s.id}`, tur: `Sipariş · ${s.kod}`, metin: kalemOzet(s.kalemler), rozet: <Rozet ton={SIPARIS_DURUM[s.durum].ton}>{SIPARIS_DURUM[s.durum].ad}</Rozet> })),
    ...(aramalar.veri ?? []).filter((a) => a.sonuc).map((a) => ({ id: a.id, tarih: a.guncelleme ?? a.olusturma, to: '/aranacaklar', tur: `Arama · ${ARAMA_KONU[a.konu]}`, metin: a.notu || a.aciklama || '—', rozet: <Rozet ton={ARAMA_SONUC[a.sonuc]?.son ? 'cizgi' : 'uyari'}>{ARAMA_SONUC[a.sonuc]?.ad}</Rozet> })),
  ].sort((a, b) => (a.tarih < b.tarih ? 1 : -1))
  const ilkArac = araclar.veri?.[0]

  return (
    <>
      <SayfaBaslik
        geri={<Bag to="/musteriler" className="mb-2 inline-flex items-center gap-1 text-[13px] text-soluk hover:text-yazi"><Ikon ad="sol" className="size-3.5" />Müşteriler</Bag>}
        baslik={x.ad}
        alt={`${TURLER[x.tur]} · ${tarih(x.olusturma)} tarihinden beri`}
        sag={
          <>
            {x.telefon && <Dugme as="a" href={telLink(x.telefon)} ikon="telefon">Ara</Dugme>}
            {x.telefon && <Dugme as="a" href={waLink(x.telefon)} target="_blank" rel="noopener noreferrer" ikon="whatsapp">WhatsApp</Dugme>}
            {gor('randevular') && x.telefon && <Dugme as={Bag} to={randevuAdresi({ ad: x.ad, telefon: x.telefon, plaka: ilkArac?.plaka })} ikon="takvim">Randevu</Dugme>}
            {gor('teklifler') && <Dugme as={Bag} to={teklifAdresi({ ad: x.ad, telefon: x.telefon, plaka: ilkArac?.plaka })} ikon="belge">Teklif</Dugme>}
            {gor('crm') && <Dugme ikon="kalp" onClick={() => setGorusme(true)}>Görüşme ekle</Dugme>}
            <Dugme ikon="kalem" onClick={() => setDuzenle(true)}>Düzenle</Dugme>
          </>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="space-y-5">
          <Kart baslik="Bilgiler">
            <Bilgiler
              satirlar={[
                ['Telefon', x.telefon ? <span className="tnum">{telefonGoster(x.telefon)}</span> : null],
                ['E-posta', x.eposta],
                ...(x.tur !== 'bireysel' ? [['Vergi no', x.vergi_no]] : []),
                ['Sadakat', sadakat?.seviye ? <span className="flex flex-wrap items-center gap-2"><Rozet ton={sadakat.seviye.ton} nokta={false}>{sadakat.seviye.ad}</Rozet><span className="text-soluk">son {SADAKAT_AY} ayda {sadakat.ziyaret} geliş</span></span> : <span className="text-soluk">{sadakat ? `Son ${SADAKAT_AY} ayda ${sadakat.ziyaret} geliş` : `Son ${SADAKAT_AY} ayda geliş yok`}</span>],
                ...(sadakat?.seviye?.avantaj || sadakat?.seviye?.indirim ? [['Avantajı', [sadakat.seviye.indirim > 0 && `Ürünlerde %${sadakat.seviye.indirim} indirim`, sadakat.seviye.avantaj].filter(Boolean).join(' · ')]] : []),
                ...(sadakat?.harcama ? [['Alışverişi', <span key="h" className="tnum">{tl(sadakat.harcama)} <span className="text-soluk">· son bir yılda {sadakat.satis} satış</span></span>]] : []),
                ['Muhasebe cari kodu', x.mikro_cari_kodu ? <span className="tnum">{x.mikro_cari_kodu}</span> : null],
                ['Not', x.notlar],
              ]}
            />
          </Kart>
          <Kart baslik="Araçlar" sag={<Dugme boyut="kucuk" ikon="arti" onClick={() => setAracEkle(true)}>Araç ekle</Dugme>} govde="">
            {araclar.veri?.length ? (
              <ul className="divide-y divide-cizgi">
                {araclar.veri.map((a) => (
                  <li key={a.id} className="px-5 py-3">
                    <p className="tnum text-[14px]">{a.plaka}</p>
                    <p className="text-[12.5px] text-soluk">{[[a.marka, a.model, a.yil].filter(Boolean).join(' '), a.lastik_ebadi, a.aku_tipi].filter(Boolean).join(' · ') || '—'}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <Bos baslik="Kayıtlı araç yok" />
            )}
          </Kart>
        </div>
        <Kart baslik="Geçmiş" sag={<span className="tnum text-[12.5px] text-soluk">{gecmis.length} kayıt</span>} govde="">
          {gecmis.length ? (
            <ul className="divide-y divide-cizgi">
              {gecmis.map((g) => (
                <li key={g.id}>
                  <Satir to={g.to}>
                    <span className="w-20 shrink-0 text-[12.5px] text-soluk">{goreli(g.tarih.length === 10 ? g.tarih + 'T12:00:00' : g.tarih)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] text-soluk">{g.tur}</span>
                      <span className="block truncate text-[13.5px]">{g.metin}</span>
                    </span>
                    {g.rozet}
                  </Satir>
                </li>
              ))}
            </ul>
          ) : (
            <Bos baslik="Henüz işlem yok" />
          )}
        </Kart>
      </div>
      <MusteriFormu acik={duzenle} kapat={() => setDuzenle(false)} kayit={x} />
      {gorusme && <GorusmeFormu musteriler={[]} ilk={{ musteri: x }} kapat={() => setGorusme(false)} />}
      <AracFormu acik={aracEkle} kapat={() => setAracEkle(false)} musteriId={x.id} />
    </>
  )
}
