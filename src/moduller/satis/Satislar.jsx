/* Günlük satış: gün, hafta ve ayın cirosu; ödeme şekli, ürün grubu ve şube kırılımı; günün satış listesi.
   Yönetici ve muhasebe bütün şubeleri ve brüt kârı görür; tezgâh kendi şubesinin satışını görür. */

import { useState } from 'react'
import { useOturum, useIslev, useKayit, useListe } from '../../lib/oturum'
import { useSubeler } from '../../lib/sube'
import { Bag, git, useRota } from '../../lib/rota'
import { gunEkle, gunISO, hataMetni, para, saat, sayi, tarihKisa, tarihSaat, telefonGoster } from '../../lib/bicim'
import { excelYaz, indir } from '../../lib/excel'
import { Alan, Bilgiler, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Yukleniyor, bildir } from '../../ui/parcalar'
import { Liste, ListeBaslik, ListeSatir, useParca } from '../../ui/Liste'
import CubukGrafik from '../../ui/Grafik'
import Ikon from '../../ui/Ikon'
import { tl } from '../../lib/tutar'
import { hesapla } from '../teklifler/teklif-hesap'
import { GRUPLAR, ODEMELER, donem, kalemOzeti, topla } from './satis-hesap'
import SatisFormu from './SatisFormu'

const KIPLER = [{ id: 'gun', ad: 'Gün' }, { id: 'hafta', ad: 'Hafta' }, { id: 'ay', ad: 'Ay' }]

function Olcut({ etiket, deger, alt, ton }) {
  return (
    <div className="rounded-xl border border-cizgi bg-yuzey p-4">
      <p className="text-[12.5px] text-soluk">{etiket}</p>
      <p className="tnum mt-2 font-display text-[26px] font-medium leading-none tracking-[-0.03em]">{deger}</p>
      {alt && <p className={`mt-2 text-[12.5px] ${ton === 'iyi' ? 'text-iyi' : ton === 'kotu' ? 'text-kotu' : 'text-soluk'}`}>{alt}</p>}
    </div>
  )
}

/** Payları çubukla gösteren liste: [{ ad, deger }] */
export function Dagilim({ satirlar, bos = 'Satış yok' }) {
  const toplam = satirlar.reduce((t, x) => t + x.deger, 0)
  const dolu = satirlar.filter((x) => x.deger > 0)
  if (!dolu.length) return <p className="text-[13.5px] text-soluk">{bos}</p>
  const enCok = Math.max(...dolu.map((x) => x.deger))
  return (
    <ul className="space-y-3">
      {dolu.map((x) => (
        <li key={x.ad}>
          <p className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="truncate">{x.ad}</span>
            <span className="tnum shrink-0">{tl(x.deger)} <span className="inline-block w-9 text-right text-[12px] text-soluk">%{Math.round((x.deger / toplam) * 100)}</span></span>
          </p>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-yuzey-2" aria-hidden="true"><span className="block h-full rounded-full bg-yazi" style={{ width: `${(x.deger / enCok) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  )
}

export default function Satislar() {
  const { kullanici, firma } = useOturum()
  const { sorgu } = useRota()
  const s = useSubeler()
  const bugun = gunISO()
  const [kip, setKip] = useState(sorgu.get('k') || 'gun')
  const [gun, setGun] = useState(sorgu.get('gun') || bugun)
  const [subeSecim, setSube] = useState('')
  const [yeni, setYeni] = useState(() => (sorgu.get('yeni') === '1' ? { teklif: sorgu.get('teklif'), urun: sorgu.get('urun') } : null))
  const acikId = sorgu.get('ac')
  const sube = s.hepsi ? subeSecim : s.benim?.id
  const d = donem(kip, gun)
  const grafikBas = kip === 'ay' ? d.bas : kip === 'hafta' ? d.bas : gunEkle(gun, -13)
  const grafikBit = kip === 'gun' ? gun : d.bit
  const bas = [d.onceBas, grafikBas].sort()[0]
  const o = useIslev('satis_ozeti', { p_bas: bas, p_bit: d.bit }, ['satislar'])
  const gunluk = useListe(kip === 'gun' ? 'satislar' : null, { esit: { tarih: gun, ...(sube ? { sube_id: sube } : {}) }, limit: 2000 })
  const ozet = (o.veri ?? []).filter((x) => !sube || x.sube_id === sube)
  const simdi = topla(ozet.filter((x) => x.tarih >= d.bas && x.tarih <= d.bit))
  const once = topla(ozet.filter((x) => x.tarih >= d.onceBas && x.tarih <= d.onceBit))
  const fark = once.toplam > 0 ? Math.round((simdi.toplam / once.toplam - 1) * 100) : null
  const bitmedi = kip === 'gun' && gun === bugun // gün bitmeden yüzde karşılaştırma yanıltır
  const gunler = []
  for (let g = grafikBas; g <= grafikBit; g = gunEkle(g, 1)) gunler.push(g)
  const grafik = gunler.map((g) => ({ anahtar: g, etiket: +g.slice(8), uzun: tarihKisa(g), deger: Math.round(topla(ozet.filter((x) => x.tarih === g)).toplam), vurgu: kip === 'gun' ? g === gun : g === bugun }))
  const satislar = gunluk.veri ?? []
  const [parca, dahaFazla] = useParca(satislar)
  const IZGARA = s.coklu && !sube ? 'md:grid-cols-[4rem_minmax(0,1fr)_minmax(0,1.6fr)_8rem_8rem_8rem]' : 'md:grid-cols-[4rem_minmax(0,1fr)_minmax(0,1.8fr)_8rem_8rem]'
  const maliGorur = ['yonetici', 'muhasebe'].includes(kullanici.rol)

  const kapatYeni = () => {
    setYeni(null)
    if (sorgu.get('yeni')) git('/satislar', { degistir: true })
  }
  const aktar = () => {
    const baslik = ['Kod', 'Saat', ...(s.coklu ? ['Şube'] : []), 'Müşteri', 'Plaka', 'Kalemler', 'Ödeme', 'KDV hariç', 'Toplam', 'Durum']
    indir(excelYaz([{ ad: tarihKisa(gun), satirlar: [baslik, ...satislar.map((x) => [x.kod, saat(x.olusturma), ...(s.coklu ? [s.ad(x.sube_id)] : []), x.ad ?? 'Perakende', x.plaka, kalemOzeti(x.kalemler), ODEMELER[x.odeme], { para: Number(x.net) }, { para: Number(x.toplam) }, x.iptal ? 'İptal' : 'Geçerli'])] }]), `gunluk-satis-${firma.kod}-${gun}.xlsx`)
  }

  return (
    <>
      <SayfaBaslik
        baslik="Günlük satış"
        alt={s.coklu ? (sube ? s.ad(sube) : 'Bütün şubeler') : null}
        sag={
          <>
            {maliGorur && kip === 'gun' && satislar.length > 0 && <Dugme ikon="indir" onClick={aktar}>Excel’e aktar</Dugme>}
            {kullanici.rol !== 'muhasebe' && <Dugme tur="ana" ikon="arti" onClick={() => setYeni({})}>Satış gir</Dugme>}
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Cipler etiket="Dönem" secenekler={KIPLER} deger={kip} onSec={setKip} />
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setGun(d.geri)} aria-label="Önceki" className="grid size-8 place-items-center rounded-lg border border-cizgi-2 bg-yuzey text-soluk hover:border-yazi hover:text-yazi"><Ikon ad="sol" /></button>
          <span className="min-w-40 text-center text-[14px] font-medium">{d.ad}</span>
          <button type="button" onClick={() => setGun(d.ileri)} disabled={d.ileri > bugun} aria-label="Sonraki" className="grid size-8 place-items-center rounded-lg border border-cizgi-2 bg-yuzey text-soluk hover:border-yazi hover:text-yazi disabled:pointer-events-none disabled:opacity-40"><Ikon ad="sag" /></button>
          {(gun < d.bas || gun > d.bit || d.bit < bugun) && <Dugme boyut="kucuk" tur="sade" onClick={() => setGun(bugun)}>Bugün</Dugme>}
        </div>
        {s.coklu && s.hepsi && (
          <select className="girdi ml-auto h-9 w-44 text-[13.5px]" value={subeSecim} onChange={(e) => setSube(e.target.value)} aria-label="Şube">
            <option value="">Bütün şubeler</option>
            {s.subeler.map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}
          </select>
        )}
      </div>

      {o.hata ? (
        <HataKutusu metin={o.hata} />
      ) : o.yukleniyor || s.yukleniyor ? (
        <Kart govde=""><Yukleniyor /></Kart>
      ) : (
        <div className="space-y-5">
          <div className={`grid grid-cols-2 gap-3 ${maliGorur ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
            <Olcut
              etiket="Ciro (KDV dahil)"
              deger={tl(simdi.toplam)}
              alt={once.toplam > 0 ? (bitmedi ? `${d.onceAd} gün sonu ${tl(once.toplam)}` : `${d.onceAd}: ${fark >= 0 ? '+' : '−'}%${Math.abs(fark)}`) : 'Karşılaştırılacak dönem yok'}
              ton={bitmedi || fark == null ? null : fark >= 0 ? 'iyi' : 'kotu'}
            />
            <Olcut etiket="KDV hariç" deger={tl(simdi.net)} alt={`KDV ${tl(simdi.toplam - simdi.net)}`} />
            <Olcut etiket="Satış sayısı" deger={sayi(simdi.adet)} alt={simdi.adet ? `satış başına ${tl(simdi.toplam / simdi.adet)}` : null} />
            {maliGorur && <Olcut etiket="Brüt kâr" deger={simdi.kar == null ? '—' : tl(simdi.kar)} alt={simdi.kar != null && simdi.net > 0 ? `%${Math.round((simdi.kar / simdi.net) * 100)} · ürün maliyeti düşüldü` : null} />}
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Kart baslik={kip === 'gun' ? 'Ciro · son 14 gün' : `Ciro · ${d.ad}`}>
              <CubukGrafik yukseklik="h-[170px] lg:h-[230px]" veriler={grafik} bicimle={tl} ozet={`${d.ad} cirosu ${tl(simdi.toplam)}`} />
            </Kart>
            <Kart baslik="Ödeme şekli">
              <Dagilim satirlar={Object.entries(ODEMELER).map(([k, ad]) => ({ ad, deger: simdi.odemeler[k] ?? 0 })).sort((a, b) => b.deger - a.deger)} />
            </Kart>
          </div>
          <div className={`grid gap-5 ${s.coklu && !sube ? 'xl:grid-cols-2' : ''}`}>
            {s.coklu && !sube && (
              <Kart baslik="Şubeler">
                <Dagilim satirlar={s.subeler.map((x) => ({ ad: x.ad, deger: simdi.subeler[x.id] ?? 0 })).sort((a, b) => b.deger - a.deger)} />
              </Kart>
            )}
            <Kart baslik="Ne satıldı">
              <Dagilim satirlar={Object.entries(GRUPLAR).map(([k, ad]) => ({ ad, deger: simdi.gruplar[k] ?? 0 })).sort((a, b) => b.deger - a.deger)} />
            </Kart>
          </div>

          {kip === 'gun' && (
            <Kart baslik="Günün satışları" sag={<span className="tnum text-[12.5px] text-soluk">{satislar.length} kayıt</span>} govde="">
              {gunluk.yukleniyor ? (
                <Yukleniyor />
              ) : satislar.length ? (
                <>
                  <ListeBaslik izgara={IZGARA} sutunlar={['Saat', 'Müşteri', 'Ne satıldı', ...(s.coklu && !sube ? ['Şube'] : []), 'Ödeme', { ad: 'Tutar', sag: true }]} />
                  <Liste>
                    {parca.map((x) => (
                      <ListeSatir key={x.id} izgara={IZGARA} secili={x.id === acikId} onClick={() => git(`/satislar?ac=${x.id}&gun=${gun}`)}>
                        <span className="tnum text-[13px] text-soluk">{saat(x.olusturma)}</span>
                        <span className="min-w-0">
                          <span className={`block truncate font-medium ${x.iptal ? 'line-through' : ''}`}>{x.ad ?? 'Perakende'}</span>
                          <span className="tnum block text-[12px] text-soluk">{x.plaka ?? x.kod}</span>
                        </span>
                        <span className="min-w-0 truncate text-[13px] text-yazi-2">{kalemOzeti(x.kalemler)}</span>
                        {s.coklu && !sube && <span className="text-[13px] text-yazi-2">{s.ad(x.sube_id)}</span>}
                        <span className="text-[13px] text-yazi-2">{x.iptal ? <Rozet ton="kotu">İptal</Rozet> : ODEMELER[x.odeme]}</span>
                        <span className={`tnum md:text-right ${x.iptal ? 'text-silik line-through' : ''}`}>{para(x.toplam)}</span>
                      </ListeSatir>
                    ))}
                  </Liste>
                  {dahaFazla}
                </>
              ) : (
                <Bos baslik="Bu gün satış girilmemiş" />
              )}
            </Kart>
          )}
        </div>
      )}
      <SatisPenceresi id={acikId} kapat={() => git(`/satislar?gun=${gun}`)} s={s} />
      {yeni && <SatisFormu ilk={yeni} kapat={kapatYeni} />}
    </>
  )
}

function SatisPenceresi({ id, kapat, s }) {
  const { veri, kullanici } = useOturum()
  const { veri: x, hata } = useKayit('satislar', id, '*, personel:profiller!satan(id,ad)')
  const [neden, setNeden] = useState(null)
  const h = x && hesapla(x.kalemler, true)
  const iptalEt = async () => {
    try {
      await veri.cagir('satis_iptal', { p_id: x.id, p_neden: neden })
      bildir(`${x.kod} iptal edildi; ürünler stoğa döndü`)
      setNeden(null)
      kapat()
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    }
  }
  return (
    <Pencere acik={!!id} kapat={kapat} baslik={x ? `${x.ad ?? 'Perakende satış'} · ${para(x.toplam)}` : 'Satış'} ust={x && `${x.kod} · ${tarihSaat(x.olusturma)}${x.personel ? ` · ${x.personel.ad}` : ''}`}>
      {hata && <HataKutusu metin={hata} />}
      {x && (
        <div className="space-y-6">
          {x.iptal && <p className="rounded-lg bg-kotu-zemin px-3.5 py-2.5 text-[13.5px] text-kotu">İptal edildi: {x.iptal_nedeni}</p>}
          <ul className="divide-y divide-cizgi">
            {h.satirlar.map((k, i) => (
              <li key={i} className="flex items-baseline gap-4 py-2.5 text-[13.5px]">
                <span className="min-w-0 flex-1">{k.ad}<span className="tnum block text-[12.5px] text-soluk">{sayi(k.adet)} {k.birim} × {para(k.fiyat)}{k.iskonto > 0 && ` · %${sayi(k.iskonto)} iskonto`}</span></span>
                <span className="tnum">{para(k.tutar)}</span>
              </li>
            ))}
            <li className="flex justify-between py-2.5 text-[13px] text-soluk"><span>KDV hariç</span><span className="tnum">{para(h.net)}</span></li>
            <li className="flex justify-between py-2.5 font-medium"><span>Toplam</span><span className="tnum">{para(h.toplam)}</span></li>
          </ul>
          <Bilgiler
            satirlar={[
              ['Ödeme', ODEMELER[x.odeme]],
              ...(s.coklu ? [['Şube', s.ad(x.sube_id)]] : []),
              ['Plaka', x.plaka ? <span className="tnum">{x.plaka}</span> : undefined],
              ['Telefon', x.telefon ? <span className="tnum">{telefonGoster(x.telefon)}</span> : undefined],
              ['Müşteri kartı', x.musteri_id ? <Bag to={`/musteriler/${x.musteri_id}`} className="underline underline-offset-4">Kartı aç</Bag> : undefined],
              ['Teklif', x.teklif_id ? <Bag to={`/teklifler?ac=${x.teklif_id}`} className="underline underline-offset-4">Teklifi aç</Bag> : undefined],
              ['İş emri', x.is_emri_id ? <Bag to={`/servis?ac=${x.is_emri_id}`} className="underline underline-offset-4">İş emrini aç</Bag> : undefined],
            ]}
          />
          {!x.iptal && ['yonetici', 'muhasebe'].includes(kullanici.rol) && (
            <div className="border-t border-cizgi pt-5">
              {neden === null ? (
                <Dugme tur="tehlike" onClick={() => setNeden('')}>Satışı iptal et</Dugme>
              ) : (
                <div className="space-y-3">
                  <Alan etiket="İptal nedeni" ipucu="Ürünler aynı şubenin stoğuna geri eklenir."><input className="girdi" value={neden} onChange={(e) => setNeden(e.target.value)} autoFocus /></Alan>
                  <div className="flex gap-2"><Dugme tur="tehlike" disabled={neden.trim().length < 3} onClick={iptalEt}>İptal et</Dugme><Dugme tur="sade" onClick={() => setNeden(null)}>Vazgeç</Dugme></div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Pencere>
  )
}
