import { useEffect, useMemo, useState } from 'react'
import { useOturum, useListe, useKayit } from '../../lib/oturum'
import { Bag, git, useRota, yerelli } from '../../lib/rota'
import { denEki, dotYasi, gunFarki, gunISO, hataMetni, sayi, tarih, tarihKisa, telefonGoster, telLink, waLink } from '../../lib/bicim'
import { Alan, Arama, Bilgiler, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { Liste, ListeBaslik, ListeSatir, useParca } from '../../ui/Liste'
import { AracMusteriAlanlari, musteriAracHazirla, useAracMusteri } from '../musteriler/musteri-yardim'
import { randevuAdresi } from '../randevular/randevu-kurallar'
import { hatirlatmaOner } from './hatirlatma'
import { erisir } from '../index'

export const MEVSIM = { yaz: 'Yaz', kis: 'Kış', dort_mevsim: 'Dört mevsim' }
const IZGARA = 'md:grid-cols-[5.5rem_minmax(0,1fr)_minmax(0,1.4fr)_7rem_5rem_7.5rem]'
const SEC = '*, musteri:musteriler(id,ad,telefon)'

/** En düşük diş derinliğine göre durum */
export function disDurumu(dis = [], mevsim) {
  const d = (dis ?? []).filter((x) => x != null)
  if (!d.length) return null
  const min = Math.min(...d)
  if (min < 1.6) return { min, ton: 'kotu', ad: 'Yasal sınırın altında' }
  if (mevsim === 'kis' && min < 4) return { min, ton: 'uyari', ad: 'Kış için 4 mm altı' }
  if (min < 3) return { min, ton: 'uyari', ad: 'Değişim yaklaşıyor' }
  return { min, ton: 'iyi', ad: 'İyi' }
}

/** Girişten sonraki ilk 1 Kasım (kış lastiği bırakıldıysa) ya da 1 Nisan (yaz lastiği) */
export default function LastikOteli() {
  const { sorgu } = useRota()
  const [suz, setSuz] = useState(sorgu.get('f') || 'depoda')
  const [ara, setAra] = useState('')
  const [yeni, setYeni] = useState(false)
  const acikId = sorgu.get('ac')
  const bugun = gunISO()
  const l = useListe('lastik_oteli', { sec: SEC, sirala: ['giris_tarihi', false], limit: 2000, ara: { metin: ara, alanlar: ['plaka', 'kod', 'ebat', 'raf'] } })
  const liste = l.veri ?? []
  const FILTRE = {
    depoda: (x) => x.durum === 'depoda',
    hatirlatma: (x) => x.durum === 'depoda' && x.hatirlatma_tarihi && gunFarki(bugun, x.hatirlatma_tarihi) <= 30,
    teslim: (x) => x.durum === 'teslim',
    tumu: () => true,
  }
  const cipler = [
    ['depoda', 'Depoda'],
    ['hatirlatma', 'Aranacaklar'],
    ['teslim', 'Teslim edildi'],
    ['tumu', 'Tümü'],
  ].map(([id, ad]) => ({ id, ad, sayi: liste.filter(FILTRE[id]).length }))
  // Depodakiler: hatırlatma tarihi en yakın (ya da geçmiş) olan üstte
  const gorunen = liste.filter(FILTRE[suz])
  if (suz === 'depoda' || suz === 'hatirlatma') gorunen.sort((a, b) => (a.hatirlatma_tarihi ?? '9999') < (b.hatirlatma_tarihi ?? '9999') ? -1 : 1)
  const depo = liste.filter(FILTRE.depoda)
  const lastik = depo.reduce((t, x) => t + x.adet, 0)

  const [parca, dahaFazla] = useParca(gorunen)
  return (
    <>
      <SayfaBaslik
        baslik="Lastik oteli"
        alt={l.veri ? `Depoda ${depo.length} set, ${sayi(lastik)} lastik` : null}
        sag={<Dugme tur="ana" ikon="arti" onClick={() => setYeni(true)}>Lastik al</Dugme>}
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Cipler secenekler={cipler} deger={suz} onSec={setSuz} />
        <Arama deger={ara} onDegis={setAra} yer="Plaka, etiket, ebat, raf" />
      </div>
      <Kart govde="">
        {l.hata ? (
          <div className="p-5"><HataKutusu metin={l.hata} /></div>
        ) : l.yukleniyor ? (
          <Yukleniyor />
        ) : gorunen.length ? (
          <>
            <ListeBaslik izgara={IZGARA} sutunlar={['Etiket', 'Araç', 'Lastik', 'Diş', 'Raf', suz === 'teslim' ? 'Teslim' : 'Hatırlatma']} />
            <Liste>
              {parca.map((x) => {
                const dis = disDurumu(x.dis_derinligi, x.mevsim)
                const gecti = x.durum === 'depoda' && x.hatirlatma_tarihi && x.hatirlatma_tarihi < bugun
                return (
                  <ListeSatir key={x.id} izgara={IZGARA} secili={x.id === acikId} onClick={() => git(`/lastik-oteli?ac=${x.id}`)}>
                    <span className="tnum text-[13px] font-medium">{x.kod}</span>
                    <span className="min-w-0">
                      <span className="block tnum text-[13.5px]">{x.plaka}</span>
                      <span className="block truncate text-[12.5px] text-soluk">{x.musteri?.ad}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px]">{x.ebat}</span>
                      <span className="block truncate text-[12.5px] text-soluk">
                        {x.adet} adet · {MEVSIM[x.mevsim]}{x.marka ? ` · ${x.marka}` : ''}{x.jantli ? ' · jantlı' : ''}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 md:block">
                      {dis && (
                        <>
                          <span className="tnum text-[13px]">{sayi(dis.min, 1)} mm</span>
                          {dis.ton !== 'iyi' && <span className="md:mt-0.5 md:block"><Rozet ton={dis.ton}>{dis.ton === 'kotu' ? '1,6 altı' : 'Az'}</Rozet></span>}
                        </>
                      )}
                    </span>
                    <span className="tnum text-[13px] text-yazi-2">{x.raf ?? '—'}</span>
                    <span className="text-[12.5px]">
                      {x.durum === 'teslim' ? (
                        <span className="text-soluk">{tarih(x.teslim_tarihi)}</span>
                      ) : gecti ? (
                        <Rozet ton="uyari">{gunFarki(x.hatirlatma_tarihi, bugun)} gün geçti</Rozet>
                      ) : (
                        <span className="text-soluk">{x.hatirlatma_tarihi ? tarihKisa(x.hatirlatma_tarihi) : '—'}</span>
                      )}
                    </span>
                  </ListeSatir>
                )
              })}
            </Liste>
            {dahaFazla}
          </>
        ) : (
          <Bos baslik={ara ? 'Aramaya uyan kayıt yok' : 'Bu süzgeçte kayıt yok'} />
        )}
      </Kart>
      <OtelPenceresi id={acikId} kapat={() => git('/lastik-oteli')} />
      <YeniKayit acik={yeni} kapat={() => setYeni(false)} />
    </>
  )
}

function OtelPenceresi({ id, kapat }) {
  const { veri, firma, kullanici } = useOturum()
  const { veri: x, hata } = useKayit('lastik_oteli', id, SEC)
  const [bekle, setBekle] = useState(false)
  const teslimEt = async () => {
    if (!confirm(`${x.kod} · ${x.plaka}: ${x.adet} lastik müşteriye teslim edildi olarak işaretlensin mi?`)) return
    setBekle(true)
    try {
      await veri.guncelle('lastik_oteli', x.id, { durum: 'teslim', teslim_tarihi: gunISO() }, SEC)
      bildir(`${x.kod} teslim edildi`)
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    } finally {
      setBekle(false)
    }
  }
  const sil = async () => {
    if (!confirm(`${x.kod} silinsin mi? Bu işlem geri alınamaz.`)) return
    try {
      await veri.sil('lastik_oteli', x.id)
      bildir(`${x.kod} silindi`)
      kapat()
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    }
  }
  const dis = x && disDurumu(x.dis_derinligi, x.mevsim)
  const wa = x?.musteri?.telefon
    ? waLink(x.musteri.telefon, `Merhaba ${x.musteri.ad}, ${denEki(firma.ad)} yazıyoruz. ${x.plaka} plakalı aracınızın ${MEVSIM[x.mevsim].toLocaleLowerCase('tr')} lastikleri (${x.adet} adet ${x.ebat}) bizde. Mevsim değişimi için size uygun bir gün ayarlayalım mı?`)
    : null

  return (
    <Pencere
      acik={!!id}
      kapat={kapat}
      genis
      baslik={x ? `${x.plaka} · ${x.adet} adet ${x.ebat}` : 'Lastik oteli'}
      ust={x && `${x.kod} · ${x.durum === 'depoda' ? `Depoda · raf ${x.raf ?? '—'}` : `Teslim edildi · ${tarih(x.teslim_tarihi)}`}`}
      alt={
        x && (
          <>
            {kullanici.rol === 'yonetici' && <Dugme tur="tehlike" ikon="cop" onClick={sil} className="mr-auto">Sil</Dugme>}
            <Dugme as="a" href={yerelli(`/lastik-oteli/${x.id}/etiket`)} target="_blank" rel="opener" ikon="etiket">Etiket</Dugme>
            {x.durum === 'depoda' && <Dugme tur="ana" ikon="onay" disabled={bekle} onClick={teslimEt}>Teslim et</Dugme>}
          </>
        )
      }
    >
      {hata && <HataKutusu metin={hata} />}
      {x && (
        <div className="space-y-6">
          {x.musteri?.telefon && (
            <div className="flex flex-wrap gap-2">
              <Dugme as="a" href={telLink(x.musteri.telefon)} ikon="telefon"><span>Ara · <span className="tnum">{telefonGoster(x.musteri.telefon)}</span></span></Dugme>
              {x.durum === 'depoda' && <Dugme as="a" href={wa} target="_blank" rel="noopener noreferrer" ikon="whatsapp">Değişim hatırlat</Dugme>}
              {x.durum === 'depoda' && erisir('randevular', kullanici.rol) && (
                <Dugme as={Bag} to={randevuAdresi({ ad: x.musteri.ad, telefon: x.musteri.telefon, plaka: x.plaka, islemler: ['mevsim', 'balans'], ilgili: { tablo: 'lastik_oteli', id: x.id, kod: x.kod } })} ikon="takvim">Randevu ver</Dugme>
              )}
            </div>
          )}
          <Bilgiler
            satirlar={[
              ['Müşteri', x.musteri ? <Bag to={`/musteriler/${x.musteri.id}`} className="underline underline-offset-4">{x.musteri.ad}</Bag> : null],
              ['Lastik', `${x.marka ?? ''} ${x.ebat} · ${MEVSIM[x.mevsim]}`.trim()],
              ['Jant', x.jantli ? 'Jantlı' : 'Jantsız'],
              ['Giriş', tarih(x.giris_tarihi)],
              ['Hatırlatma', x.hatirlatma_tarihi ? tarih(x.hatirlatma_tarihi) : null],
              ['Not', x.notlar],
            ]}
          />
          {(x.dis_derinligi?.length || x.dot?.length) && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[13.5px] font-semibold">Lastik başına</p>
                {dis && <Rozet ton={dis.ton}>{dis.ad}</Rozet>}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {Array.from({ length: x.adet }, (_, i) => {
                  const d = x.dis_derinligi?.[i]
                  const yas = dotYasi(x.dot?.[i])
                  return (
                    <div key={i} className="rounded-lg bg-yuzey-2 px-3 py-2.5">
                      <p className="text-[12px] text-soluk">{['Sol ön', 'Sağ ön', 'Sol arka', 'Sağ arka'][i] ?? `${i + 1}. lastik`}</p>
                      <p className="tnum mt-1 font-display text-[18px] font-medium">{d != null ? `${sayi(d, 1)} mm` : '—'}</p>
                      <p className="tnum text-[11.5px] text-soluk">
                        DOT {x.dot?.[i] ?? '—'}
                        {yas != null && <span className={yas >= 10 ? 'text-kotu' : yas >= 5 ? 'text-uyari' : ''}> · {yas} yaşında</span>}
                      </p>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </Pencere>
  )
}

const BOS = { ebat: '', marka: '', adet: '4', mevsim: 'yaz', jantli: false, dis: ['', '', '', ''], dot: ['', '', '', ''], raf: '', hatirlatma: hatirlatmaOner('yaz'), notlar: '' }

function YeniKayit({ acik, kapat }) {
  const { veri } = useOturum()
  const am = useAracMusteri()
  const [f, setF] = useState(BOS)
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const d = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }))
  const adet = +f.adet
  useEffect(() => {
    const e = am.d.bulunan?.lastik_ebadi
    if (e) setF((x) => ({ ...x, ebat: x.ebat || e }))
  }, [am.d.bulunan])
  const mevsimSec = (m) => setF((x) => ({ ...x, mevsim: m, hatirlatma: hatirlatmaOner(m) }))
  const sayilar = useMemo(() => f.dis.slice(0, adet).map((s) => (s === '' ? null : Number(String(s).replace(',', '.')))), [f.dis, adet])
  const gecerli = am.gecerli && f.ebat.trim()

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const { musteri_id, arac_id } = await musteriAracHazirla(veri, am.deger)
      const k = await veri.ekle('lastik_oteli', {
        musteri_id, arac_id, plaka: am.plaka, ebat: f.ebat.trim().toUpperCase(), marka: f.marka.trim() || null, adet, mevsim: f.mevsim, jantli: f.jantli,
        dis_derinligi: sayilar.some((x) => x != null) ? sayilar : null,
        dot: f.dot.slice(0, adet).some(Boolean) ? f.dot.slice(0, adet).map((s) => s.replace(/\D/g, '') || null) : null,
        raf: f.raf.trim().toUpperCase() || null, hatirlatma_tarihi: f.hatirlatma || null, notlar: f.notlar.trim() || null,
      })
      bildir(`${k.kod} kaydedildi`, { eylem: <a href={yerelli(`/lastik-oteli/${k.id}/etiket`)} target="_blank" rel="opener" className="font-medium underline underline-offset-4">Etiketi yazdır</a> })
      setF(BOS)
      am.setD({ plakaGirdi: '', ad: '', telefonGirdi: '', bulunan: null, arandi: false })
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
    } finally {
      setBekle(false)
    }
  }

  const dizi = (k, i) => (e) => setF((x) => ({ ...x, [k]: x[k].map((v, j) => (j === i ? e.target.value : v)) }))
  const konum = ['Sol ön', 'Sağ ön', 'Sol arka', 'Sağ arka']

  return (
    <Pencere
      acik={acik}
      kapat={kapat}
      genis
      baslik="Lastik al"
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
          <h3 className="text-[13.5px] font-semibold">Lastikler</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <Alan etiket="Ebat" zorunlu>
              <input className="girdi tnum uppercase" value={f.ebat} onChange={d('ebat')} placeholder="205/55 R16" />
            </Alan>
            <Alan etiket="Marka">
              <input className="girdi" value={f.marka} onChange={d('marka')} list="lastik-markalari" />
            </Alan>
            <Alan etiket="Raf">
              <input className="girdi uppercase" value={f.raf} onChange={d('raf')} placeholder="A-01" />
            </Alan>
          </div>
          <datalist id="lastik-markalari">
            {['Continental', 'Petlas', 'Goodyear', 'Matador', 'Barum', 'Michelin', 'Bridgestone', 'Lassa', 'Pirelli'].map((m) => <option key={m} value={m} />)}
          </datalist>
          <div className="flex flex-wrap gap-x-8 gap-y-4">
            <Secenek etiket="Mevsim" secenekler={Object.entries(MEVSIM)} deger={f.mevsim} onSec={mevsimSec} />
            <Secenek etiket="Adet" secenekler={[['2', '2'], ['4', '4']]} deger={f.adet} onSec={d('adet')} />
            <label className="flex items-center gap-3 self-end pb-2 text-[14px]">
              <input type="checkbox" checked={f.jantli} onChange={d('jantli')} className="size-4 accent-yazi" />
              Jantlı
            </label>
          </div>
        </section>
        <section className="space-y-3">
          <h3 className="text-[13.5px] font-semibold">Diş derinliği ve DOT</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: adet }, (_, i) => (
              <fieldset key={i} className="space-y-2 rounded-lg border border-cizgi p-3">
                <legend className="px-1 text-[12px] text-soluk">{adet === 2 ? `${i + 1}. lastik` : konum[i]}</legend>
                <input className="girdi tnum" inputMode="decimal" value={f.dis[i]} onChange={dizi('dis', i)} placeholder="mm" aria-label={`${konum[i]} diş derinliği (mm)`} />
                <input className="girdi tnum" inputMode="numeric" maxLength={4} value={f.dot[i]} onChange={dizi('dot', i)} placeholder="DOT (2323)" aria-label={`${konum[i]} DOT kodu`} />
              </fieldset>
            ))}
          </div>
          {disDurumu(sayilar, f.mevsim)?.ton !== 'iyi' && disDurumu(sayilar, f.mevsim) && (
            <p className="text-[12.5px] text-uyari">{disDurumu(sayilar, f.mevsim).ad}: müşteriye değişim önerilebilir.</p>
          )}
        </section>
        <section className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Hatırlatma tarihi" ipucu="Bu tarihte müşteri “Aranacaklar” listesine düşer.">
            <input type="date" className="girdi" value={f.hatirlatma} onChange={d('hatirlatma')} />
          </Alan>
          <Alan etiket="Not">
            <input className="girdi" value={f.notlar} onChange={d('notlar')} />
          </Alan>
        </section>
      </div>
    </Pencere>
  )
}
