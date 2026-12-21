import { useEffect, useMemo, useState } from 'react'
import { useOturum, useListe, useKayit } from '../../lib/oturum'
import { Bag, git, useRota, yerelli } from '../../lib/rota'
import { gunEkle, gunISO, hataMetni, para, sayi, tarih, tarihSaat, telefonGoster, telLink, waLink } from '../../lib/bicim'
import { Alan, Arama, Bilgiler, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Yukleniyor, bildir } from '../../ui/parcalar'
import { Liste, ListeBaslik, ListeSatir, useParca } from '../../ui/Liste'
import { AracMusteriAlanlari, musteriAracHazirla, useAracMusteri } from '../musteriler/musteri-yardim'
import { DURUMLAR, hesapla, ozet, teklifMesaji } from './teklif-hesap'
import { KalemListesi, useKalemler } from './Kalemler'
import { useSadakat } from '../musteriler/sadakat'
import UrunSecici from '../stok/UrunSecici'
import { TURLER, aractanSuzgec } from '../stok/urun-kurallar'
import { randevuAdresi } from '../randevular/randevu-kurallar'
import { erisir } from '../index'

const SEC = '*, musteri:musteriler(id,ad,telefon), personel:profiller!hazirlayan(id,ad)'
const IZGARA = 'md:grid-cols-[7.5rem_minmax(0,1.1fr)_minmax(0,1.5fr)_8rem_8rem]'

/** Kalemlerden randevu işlemi tahmini */
export function islemTahmin(kalemler = []) {
  const m = kalemler.map((k) => k.ad.toLocaleLowerCase('tr')).join(' ')
  const r = []
  if (/lastik|balans/.test(m)) r.push('lastik', 'balans')
  if (/akü/.test(m)) r.push('aku')
  if (/ön düzen|rot/.test(m)) r.push('rot')
  if (/jant/.test(m)) r.push('jant')
  return r.length ? [...new Set(r)] : ['diger']
}

export default function Teklifler() {
  const { firma } = useOturum()
  const { sorgu } = useRota()
  const [urunTuru, setUrunTuru] = useState('')
  const [durum, setDurum] = useState(sorgu.get('d') || 'acik')
  const [ara, setAra] = useState('')
  const [duzenle, setDuzenle] = useState(() => (sorgu.get('yeni') === '1' ? { ilk: adrestenTaslak(sorgu) } : null))
  const acikId = sorgu.get('ac')
  const l = useListe('teklifler', { limit: 2000, ara: { metin: ara, alanlar: ['ad', 'telefon', 'plaka', 'kod'] } })
  const liste = l.veri ?? []
  const ACIK = ['taslak', 'gonderildi']
  const cipler = [
    { id: 'acik', ad: 'Açık', sayi: liste.filter((t) => ACIK.includes(t.durum)).length },
    ...Object.entries(DURUMLAR).map(([id, d]) => ({ id, ad: d.ad, sayi: liste.filter((t) => t.durum === id).length })),
    { id: 'tumu', ad: 'Tümü', sayi: liste.length },
  ]
  const turSecenek = firma.paketler.includes('stok') ? firma.urunTurleri : []
  const gorunen = liste.filter((t) => !urunTuru || teklifTurleri(t).includes(urunTuru)).filter((t) => (durum === 'tumu' ? true : durum === 'acik' ? ACIK.includes(t.durum) : t.durum === durum))
  const ay = gunISO().slice(0, 7)
  const buAy = liste.filter((t) => gunISO(t.olusturma).slice(0, 7) === ay)
  const kabul = buAy.filter((t) => t.durum === 'kabul')
  const kapatDuzenle = () => {
    setDuzenle(null)
    if (sorgu.get('yeni')) git('/teklifler', { degistir: true })
  }

  const [parca, dahaFazla] = useParca(gorunen)
  return (
    <>
      <SayfaBaslik
        baslik="Teklifler"
        alt={l.veri ? `Bu ay ${buAy.length} teklif · kabul edilen ${kabul.length}, toplam ${para(kabul.reduce((s, t) => s + Number(t.toplam), 0))}` : null}
        sag={
          <>
            {turSecenek.map((t) => <Dugme key={t} ikon={TURLER[t].ikon} onClick={() => setDuzenle({ ilk: { tur: t } })}>{TURLER[t].ad} teklifi</Dugme>)}
            <Dugme tur="ana" ikon="arti" onClick={() => setDuzenle({ ilk: {} })}>Teklif hazırla</Dugme>
          </>
        }
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Cipler secenekler={cipler} deger={durum} onSec={setDurum} />
        <div className="flex items-center gap-2">
          {turSecenek.length > 1 && (
            <select className="girdi w-36" value={urunTuru} onChange={(e) => setUrunTuru(e.target.value)} aria-label="Ürün türü">
              <option value="">Bütün ürünler</option>
              {turSecenek.map((t) => <option key={t} value={t}>{TURLER[t].ad}</option>)}
              <option value="hizmet">Yalnız hizmet</option>
            </select>
          )}
          <Arama deger={ara} onDegis={setAra} yer="Ad, telefon, plaka, kod" />
        </div>
      </div>
      <Kart govde="">
        {l.hata ? (
          <div className="p-5"><HataKutusu metin={l.hata} /></div>
        ) : l.yukleniyor ? (
          <Yukleniyor />
        ) : gorunen.length ? (
          <>
            <ListeBaslik izgara={IZGARA} sutunlar={['Tarih', 'Müşteri', 'Kalemler', { ad: 'Toplam', sag: true }, 'Durum']} />
            <Liste>
              {parca.map((t) => {
                const gecti = t.durum === 'gonderildi' && t.gecerlilik && t.gecerlilik < gunISO()
                return (
                  <ListeSatir key={t.id} izgara={IZGARA} secili={t.id === acikId} onClick={() => git(`/teklifler?ac=${t.id}`)}>
                    <span className="flex items-baseline gap-2 text-[12.5px] text-soluk md:block">
                      <span className="md:block">{tarih(t.olusturma)}</span>
                      <span className="tnum text-[11.5px]">{t.kod}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{t.ad}</span>
                      <span className="tnum block text-[12.5px] text-soluk">{telefonGoster(t.telefon)}{t.plaka && <span className="tnum"> · {t.plaka}</span>}</span>
                    </span>
                    <span className="min-w-0 truncate text-[13px] text-yazi-2">{ozet(t.kalemler)}</span>
                    <span className="tnum text-[13.5px] md:text-right">{para(t.toplam)}</span>
                    <span className="flex flex-wrap gap-1.5">
                      <Rozet ton={DURUMLAR[t.durum].ton}>{DURUMLAR[t.durum].ad}</Rozet>
                      {gecti && <Rozet ton="cizgi">Süresi geçti</Rozet>}
                    </span>
                  </ListeSatir>
                )
              })}
            </Liste>
            {dahaFazla}
          </>
        ) : (
          <Bos baslik={ara ? 'Aramaya uyan teklif yok' : 'Bu durumda teklif yok'} />
        )}
      </Kart>
      <TeklifPenceresi id={acikId} kapat={() => git('/teklifler')} duzenle={(kayit) => setDuzenle({ kayit })} />
      {duzenle && <TeklifDuzenle kayit={duzenle.kayit} ilk={duzenle.ilk ?? {}} kapat={kapatDuzenle} />}
    </>
  )
}

/** Teklifte hangi ürün türleri var? Stoktan seçilende kayıtlı; elle yazılanda addan anlaşılır */
export function teklifTurleri(t) {
  const r = new Set()
  for (const k of t.kalemler) {
    const ad = k.ad.toLocaleLowerCase('tr')
    if (k.grup && TURLER[k.grup]) r.add(k.grup)
    else if (/lastik/.test(ad) && !/değişim|montaj|saklama|balans/.test(ad)) r.add('lastik')
    else if (/(^| )akü( |$)/.test(ad) && !/test|montaj/.test(ad)) r.add('aku')
    else if (/(^| )jant( |$)/.test(ad) && !/doğrult|boya/.test(ad)) r.add('jant')
  }
  return r.size ? [...r] : ['hizmet']
}

function adrestenTaslak(s) {
  return {
    tur: s.get('tur') || undefined,
    ad: s.get('ad') ?? '',
    telefon: s.get('tel') ?? '',
    plaka: s.get('plaka') ?? '',
    talep: s.get('talep') ?? null,
    kalemler: s.getAll('kalem').map((x) => {
      const [adet, ...ad] = x.split('|')
      return { ad: ad.join('|'), adet: adet || '1', birim: 'adet', fiyat: '', iskonto: '', kdv: 20 }
    }),
  }
}

function TeklifDuzenle({ kayit, ilk, kapat }) {
  const { veri, kullanici, firma } = useOturum()
  const stokVar = firma.paketler.includes('stok')
  const fl = useListe('fiyat_listesi', { esit: { aktif: true }, sirala: ['sira', true], limit: 1000 })
  const fiyatlar = fl.veri ?? []
  const am = useAracMusteri({ plaka: kayit?.plaka ?? ilk.plaka, ad: kayit?.ad ?? ilk.ad, telefon: kayit?.telefon ?? ilk.telefon }, { plakaZorunlu: false })
  const k2 = useKalemler(kayit?.kalemler ?? null, ilk.kalemler, fiyatlar)
  const [kdvDahil, setKdvDahil] = useState(kayit?.kdv_dahil ?? true)
  const [gecerlilik, setGecerlilik] = useState(kayit?.gecerlilik ?? gunEkle(gunISO(), 7))
  const [notlar, setNotlar] = useState(kayit?.notlar ?? '')
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)

  const sayisal = k2.sayisal
  const h = hesapla(sayisal, kdvDahil)
  const gecerli = am.gecerli && k2.gecerli
  // Kayıtlı aracın lastik ebadı ve akü tipi biliniyorsa süzgeç dolu gelir
  const arac = am.d.bulunan
  const ilkSuzgec = useMemo(() => aractanSuzgec(arac), [arac])
  const seviye = useSadakat().harita.get(arac?.musteri_id)?.seviye

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const { musteri_id, arac_id } = await musteriAracHazirla(veri, am.deger)
      const alanlar = {
        ad: am.deger.ad, telefon: am.deger.telefon, plaka: am.deger.plaka, musteri_id, arac_id,
        kalemler: sayisal, kdv_dahil: kdvDahil, toplam: h.toplam, gecerlilik: gecerlilik || null, notlar: notlar.trim() || null,
      }
      let k
      if (kayit) {
        k = await veri.guncelle('teklifler', kayit.id, alanlar)
        bildir(`${k.kod} güncellendi`)
      } else {
        k = await veri.ekle('teklifler', { ...alanlar, talep_id: ilk.talep ?? null, hazirlayan: kullanici.id, durum: 'taslak' })
        if (ilk.talep) {
          const t = await veri.getir('talepler', ilk.talep).catch(() => null)
          if (t && ['yeni', 'ulasildi'].includes(t.durum)) await veri.guncelle('talepler', t.id, { durum: 'teklif', ...(t.atanan ? {} : { atanan: kullanici.id }) })
        }
        bildir(`${k.kod} hazırlandı`)
      }
      kapat()
      git(`/teklifler?ac=${k.id}`)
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
      genis
      baslik={kayit ? `${kayit.kod} · düzenle` : 'Teklif hazırla'}
      alt={
        <>
          <span className="mr-auto text-[13.5px]">Toplam <span className="tnum font-medium">{para(h.toplam)}</span></span>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme>
        </>
      }
    >
      <div className="space-y-7">
        {hata && <HataKutusu metin={hata} />}
        <section className="space-y-4">
          <h3 className="text-[13.5px] font-semibold">Müşteri</h3>
          <AracMusteriAlanlari am={am} />
        </section>

        {stokVar && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[13.5px] font-semibold">Stoktan ürün seç</h3>
              {arac && (arac.lastik_ebadi || arac.aku_tipi) && <p className="tnum text-[12.5px] text-soluk">{arac.plaka}: {[arac.lastik_ebadi, arac.aku_tipi].filter(Boolean).join(' · ')}</p>}
            </div>
            <UrunSecici key={arac?.id ?? 'yok'} onEkle={k2.urunEkle} ilkTur={ilk.tur} ilkSuzgec={ilkSuzgec} />
          </section>
        )}

        <KalemListesi k={k2} fiyatlar={fiyatlar} seviye={seviye} />

        <section className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
          <div className="space-y-4">
            <label className="flex items-center gap-3 text-[14px]">
              <input type="checkbox" checked={kdvDahil} onChange={(e) => setKdvDahil(e.target.checked)} className="size-4 accent-yazi" />
              Fiyatlar KDV dahil
            </label>
            <Alan etiket="Geçerlilik" ipucu="Bu tarihten sonra fiyat yeniden verilir.">
              <input type="date" className="girdi" value={gecerlilik ?? ''} onChange={(e) => setGecerlilik(e.target.value)} />
            </Alan>
            <Alan etiket="Not" ipucu="Teklifte ve çıktıda görünür.">
              <textarea className="girdi" rows={2} value={notlar} onChange={(e) => setNotlar(e.target.value)} placeholder="Ör. Montaj ve balans dahildir." />
            </Alan>
          </div>
          <Toplamlar h={h} />
        </section>
      </div>
    </Pencere>
  )
}

export function Toplamlar({ h, className = '' }) {
  return (
    <dl className={`self-start rounded-lg bg-yuzey-2 px-4 py-3 text-[13.5px] ${className}`}>
      {h.iskonto > 0 && (
        <div className="flex justify-between py-1"><dt className="text-soluk">İskonto</dt><dd className="tnum">−{para(h.iskonto)}</dd></div>
      )}
      <div className="flex justify-between py-1"><dt className="text-soluk">Ara toplam (KDV hariç)</dt><dd className="tnum">{para(h.net)}</dd></div>
      {h.kdvler.map((k) => (
        <div key={k.oran} className="flex justify-between py-1"><dt className="text-soluk">KDV %{k.oran}</dt><dd className="tnum">{para(k.tutar)}</dd></div>
      ))}
      <div className="mt-1 flex justify-between border-t border-cizgi-2 pt-2 font-medium"><dt>Toplam</dt><dd className="tnum text-[15px]">{para(h.toplam)}</dd></div>
    </dl>
  )
}

function TeklifPenceresi({ id, kapat, duzenle }) {
  const { veri, firma, kullanici } = useOturum()
  const { veri: t, hata } = useKayit('teklifler', id, SEC)
  const [red, setRed] = useState(null)
  const [bekle, setBekle] = useState(false)
  useEffect(() => setRed(null), [id])

  const guncelle = async (alanlar, mesaj, eylem) => {
    setBekle(true)
    try {
      await veri.guncelle('teklifler', t.id, alanlar, SEC)
      bildir(mesaj, { eylem })
      return true
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
      return false
    } finally {
      setBekle(false)
    }
  }
  const sil = async () => {
    if (!confirm(`${t.kod} silinsin mi? Bu işlem geri alınamaz.`)) return
    try {
      await veri.sil('teklifler', t.id)
      bildir(`${t.kod} silindi`)
      kapat()
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    }
  }

  const randevuGorur = erisir('randevular', kullanici.rol)
  const siparisGorur = erisir('siparisler', kullanici.rol)
  const satisGorur = firma.paketler.includes('stok') && erisir('satislar', kullanici.rol)
  const satislar = useListe(id && satisGorur ? 'satislar' : null, { esit: { teklif_id: id ?? '', iptal: false }, sirala: null, limit: 1 })
  const bagliSatis = satislar.veri?.[0] ?? null
  const bagli = useListe(id && siparisGorur ? 'siparisler' : null, { esit: { teklif_id: id ?? '' }, sirala: null, limit: 5 })
  const bagliSiparis = bagli.veri?.[0] ?? null
  const h = t && hesapla(t.kalemler, t.kdv_dahil)
  const randevu = t && randevuAdresi({ ad: t.ad, telefon: t.telefon, plaka: t.plaka, islemler: islemTahmin(t.kalemler), ilgili: { tablo: 'teklifler', id: t.id, kod: t.kod } })
  const gecti = t?.gecerlilik && t.gecerlilik < gunISO() && ['taslak', 'gonderildi'].includes(t.durum)

  return (
    <Pencere
      acik={!!id}
      kapat={kapat}
      genis
      baslik={t ? `${t.ad} · ${para(t.toplam)}` : 'Teklif'}
      ust={t && `${t.kod} · ${tarihSaat(t.olusturma)}${t.personel ? ` · ${t.personel.ad}` : ''}`}
      alt={
        t && (
          <>
            {kullanici.rol === 'yonetici' && <Dugme tur="tehlike" ikon="cop" onClick={sil} className="mr-auto">Sil</Dugme>}
            <Dugme as="a" href={yerelli(`/teklifler/${t.id}/yazdir`)} target="_blank" rel="opener" ikon="yazdir">Yazdır / PDF</Dugme>
            <Dugme ikon="kalem" onClick={() => duzenle(t)}>Düzenle</Dugme>
          </>
        )
      }
    >
      {hata && <HataKutusu metin={hata} />}
      {t && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Rozet ton={DURUMLAR[t.durum].ton}>{DURUMLAR[t.durum].ad}</Rozet>
            {gecti && <Rozet ton="cizgi">Geçerlilik süresi geçti</Rozet>}
            {t.gonderim_tarihi && <span className="text-[12.5px] text-soluk">Gönderildi: {tarihSaat(t.gonderim_tarihi)}</span>}
          </div>

          <div className="flex flex-wrap gap-2">
            {t.telefon && <Dugme as="a" href={telLink(t.telefon)} ikon="telefon"><span>Ara · <span className="tnum">{telefonGoster(t.telefon)}</span></span></Dugme>}
            {t.telefon && (
              <Dugme
                as="a"
                href={waLink(t.telefon, teklifMesaji(t, firma, kullanici.ad))}
                target="_blank"
                rel="noopener noreferrer"
                ikon="whatsapp"
                onClick={() => t.durum === 'taslak' && guncelle({ durum: 'gonderildi', gonderim_tarihi: new Date().toISOString() }, `${t.kod} gönderildi olarak işaretlendi`)}
              >
                WhatsApp’tan gönder
              </Dugme>
            )}
            {t.durum === 'taslak' && !t.telefon && (
              <Dugme onClick={() => guncelle({ durum: 'gonderildi', gonderim_tarihi: new Date().toISOString() }, `${t.kod} gönderildi olarak işaretlendi`)}>Gönderildi olarak işaretle</Dugme>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[30rem] text-[13.5px]">
              <thead>
                <tr className="border-b border-cizgi text-left text-[12px] text-soluk">
                  <th className="py-2 pr-3 font-medium">Ürün / hizmet</th>
                  <th className="px-3 py-2 text-right font-medium">Adet</th>
                  <th className="px-3 py-2 text-right font-medium">Birim fiyat</th>
                  <th className="py-2 pl-3 text-right font-medium">Tutar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cizgi">
                {h.satirlar.map((k, i) => (
                  <tr key={i}>
                    <td className="py-2.5 pr-3">{k.ad}{k.iskonto > 0 && <span className="text-[12.5px] text-soluk"> · %{sayi(k.iskonto)} iskonto</span>}</td>
                    <td className="tnum px-3 py-2.5 text-right tnum">{sayi(k.adet)} <span className="font-sans text-[12px] text-soluk">{k.birim}</span></td>
                    <td className="tnum px-3 py-2.5 text-right tnum">{para(k.fiyat)}</td>
                    <td className="tnum py-2.5 pl-3 text-right tnum">{para(k.tutar)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end">
            <Toplamlar h={h} className="w-full sm:w-80" />
          </div>
          <p className="text-[12.5px] text-soluk">Fiyatlar KDV {t.kdv_dahil ? 'dahil' : 'hariç'} girildi.</p>

          <Bilgiler
            satirlar={[
              ['Plaka', t.plaka ? <span className="tnum">{t.plaka}</span> : null],
              ['Geçerlilik', t.gecerlilik ? tarih(t.gecerlilik) : null],
              ['Not', t.notlar],
              ['Müşteri kartı', t.musteri_id ? <Bag to={`/musteriler/${t.musteri_id}`} className="underline underline-offset-4">Kartı aç</Bag> : null],
              ['Talep', t.talep_id ? <Bag to={`/talepler?ac=${t.talep_id}`} className="underline underline-offset-4">Talebi aç</Bag> : undefined],
              ['Red nedeni', t.durum === 'red' ? t.red_nedeni : undefined],
            ]}
          />

          {['taslak', 'gonderildi'].includes(t.durum) && (
            <section className="space-y-3 border-t border-cizgi pt-5">
              <p className="text-[13.5px] font-semibold">Müşterinin cevabı</p>
              {red === null ? (
                <div className="flex flex-wrap gap-2">
                  <Dugme
                    tur="ana"
                    ikon="onay"
                    disabled={bekle}
                    onClick={() =>
                      guncelle({ durum: 'kabul' }, `${t.kod} kabul edildi`, randevuGorur && <Bag to={randevu} className="font-medium underline underline-offset-4">Randevu ver</Bag>)
                    }
                  >
                    Kabul edildi
                  </Dugme>
                  <Dugme onClick={() => setRed('')}>Reddedildi</Dugme>
                </div>
              ) : (
                <div className="space-y-3">
                  <Alan etiket="Neden kabul edilmedi?" ipucu="Fiyat, stok, başka yerden aldı…">
                    <input className="girdi" value={red} onChange={(e) => setRed(e.target.value)} autoFocus />
                  </Alan>
                  <div className="flex gap-2">
                    <Dugme tur="sade" onClick={() => setRed(null)}>Vazgeç</Dugme>
                    <Dugme tur="tehlike" disabled={bekle} onClick={async () => (await guncelle({ durum: 'red', red_nedeni: red.trim() || null }, `${t.kod} reddedildi olarak kaydedildi`)) && setRed(null)}>
                      Kaydet
                    </Dugme>
                  </div>
                </div>
              )}
            </section>
          )}
          {t.durum === 'kabul' && (randevuGorur || siparisGorur || satisGorur) && (
            <div className="flex flex-wrap items-center gap-3 border-t border-cizgi pt-5">
              {satisGorur && <Dugme as={Bag} to={bagliSatis ? `/satislar?ac=${bagliSatis.id}&gun=${bagliSatis.tarih}` : `/satislar?yeni=1&teklif=${t.id}`} tur={bagliSatis ? 'cizgi' : 'ana'} ikon="kasa">{bagliSatis ? `${bagliSatis.kod} satışı` : 'Satışa çevir'}</Dugme>}
              {randevuGorur && <Dugme as={Bag} to={randevu} tur={satisGorur ? 'cizgi' : 'ana'} ikon="takvim">Randevu ver</Dugme>}
              {siparisGorur &&
                (bagliSiparis ? (
                  <Dugme as={Bag} to={`/siparisler?ac=${bagliSiparis.id}`} ikon="kutu">{bagliSiparis.kod} siparişi</Dugme>
                ) : (
                  <Dugme as={Bag} to={`/siparisler?yeni=1&teklif=${t.id}`} ikon="kutu">Sipariş oluştur</Dugme>
                ))}
              <span className="text-[12.5px] text-soluk">{siparisGorur && !bagliSiparis ? 'Ürün stokta yoksa sipariş açın; gelince müşteriye haber verilir.' : 'Montaj için gün ve saat ayarlayın.'}</span>
            </div>
          )}
          {['kabul', 'red'].includes(t.durum) && (
            <button type="button" className="text-[12.5px] text-soluk underline underline-offset-4 hover:text-yazi" onClick={() => guncelle({ durum: 'gonderildi' }, `${t.kod} yeniden açıldı`)}>
              Cevabı geri al
            </button>
          )}
        </div>
      )}
    </Pencere>
  )
}
