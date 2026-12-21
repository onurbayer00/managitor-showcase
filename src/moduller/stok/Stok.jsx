/* Stok: lastik, akü ve jant ayrı ayrı, her birinin kendi süzgeciyle. Çok şubeli firmada her ürünün
   yanında bütün şubelerin adedi görünür; başka şubede olan ürün buradan istenir (şubeler arası). */

import { useEffect, useMemo, useState } from 'react'
import { useOturum, useListe } from '../../lib/oturum'
import { git, useRota } from '../../lib/rota'
import { goreli, hataMetni, para, sayi, sayiOku } from '../../lib/bicim'
import { Alan, Arama, Bilgiler, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { useParca } from '../../ui/Liste'
import Ikon from '../../ui/Ikon'
import { AKU_TIPLERI, MALZEMELER, MEVSIMLER, SINIFLAR, TURLER, suz, urunAdi, urunAlt } from './urun-kurallar'
import { adetOf, azaldiMi, useStok } from './stok-veri'
import Suzgec from './Suzgec'
import Transferler from './Transferler'
import UrunFormu from './UrunFormu'

export const HAREKET = { giris: 'Mal girişi', cikis: 'Çıkış', sayim: 'Sayım', satis: 'Satış', iade: 'İade', transfer: 'Şubeler arası' }

export default function Stok() {
  const { firma, kullanici } = useOturum()
  const { sorgu } = useRota()
  const stok = useStok()
  const bolum = sorgu.get('t') || firma.urunTurleri[0]
  const [suzgec, setSuzgec] = useState({})
  const [ara, setAra] = useState('')
  const [durum, setDurum] = useState(sorgu.get('d') || 'hepsi')
  const [yeni, setYeni] = useState(false)
  const [subeSecim, setSube] = useState(null)
  const sube = stok.subeler.find((s) => s.id === subeSecim) ?? stok.varsayilan
  const acik = sorgu.get('ac')
  const bekleyen = useListe(stok.coklu ? 'transferler' : null, { icinde: { durum: ['istendi', 'yolda'] }, sirala: null })
  const bana = (bekleyen.veri ?? []).filter((t) => stok.hepsi || (t.durum === 'istendi' ? t.kaynak_id : t.hedef_id) === stok.benim?.id).length
  const transferMi = bolum === 'transfer' && stok.coklu
  const tur = firma.urunTurleri.includes(bolum) ? bolum : firma.urunTurleri[0]
  const git2 = (t) => {
    setDurum('hepsi')
    git(`/stok?t=${t}`, { degistir: true })
  }
  const f = suzgec[tur] ?? {}

  const sekmeler = [...firma.urunTurleri.map((t) => ({ id: t, ad: TURLER[t].ad })), ...(stok.coklu ? [{ id: 'transfer', ad: 'Şubeler arası', sayi: bana || null }] : [])]
  const suzulen = useMemo(() => suz(stok.urunler, tur, f, ara), [stok.urunler, tur, f, ara])
  const DURUM = {
    hepsi: () => true,
    var: (u) => adetOf(u, sube?.id) > 0,
    azalan: (u) => azaldiMi(u.subeler.get(sube?.id)),
    baska: (u) => adetOf(u, sube?.id) === 0 && u.toplam > 0,
  }
  const durumlar = [
    { id: 'hepsi', ad: 'Hepsi' },
    { id: 'var', ad: 'Stokta olan' },
    { id: 'azalan', ad: 'Azalan ve biten' },
    ...(stok.coklu ? [{ id: 'baska', ad: 'Bende yok, başka şubede var' }] : []),
  ].map((x) => ({ ...x, sayi: suzulen.filter(DURUM[x.id]).length }))
  const gorunen = suzulen.filter(DURUM[durum] ?? DURUM.hepsi)
  const [parca, dahaFazla] = useParca(gorunen, 40)
  const toplamAdet = stok.urunler.filter((u) => u.tur === tur).reduce((t, u) => t + (stok.coklu ? u.toplam : adetOf(u, sube?.id)), 0)

  return (
    <>
      <SayfaBaslik
        baslik="Stok"
        alt={stok.yukleniyor || transferMi ? (stok.coklu ? `${stok.subeler.length} nokta` : null) : `${TURLER[tur].ad}: ${sayi(toplamAdet)} adet${stok.coklu ? `, ${stok.subeler.length} noktada` : ''}`}
        sag={kullanici.rol === 'yonetici' && <Dugme tur="ana" ikon="arti" onClick={() => setYeni(true)}>Ürün ekle</Dugme>}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Cipler etiket="Bölüm" secenekler={sekmeler} deger={transferMi ? 'transfer' : tur} onSec={git2} />
        {stok.coklu && !transferMi && sube && (
          <label className="flex items-center gap-2 text-[13px] text-soluk">
            Şube
            <select className="girdi h-9 w-44 text-[13.5px]" value={sube.id} onChange={(e) => setSube(e.target.value)}>
              {stok.subeler.map((s) => <option key={s.id} value={s.id}>{s.ad}{s.id === stok.benim?.id ? ' (şubem)' : ''}</option>)}
            </select>
          </label>
        )}
      </div>

      {stok.hata ? (
        <HataKutusu metin={stok.hata} />
      ) : stok.yukleniyor ? (
        <Kart govde=""><Yukleniyor /></Kart>
      ) : transferMi ? (
        <Transferler stok={stok} />
      ) : (
        <>
          <div className="mb-4 space-y-3 rounded-xl border border-cizgi bg-yuzey p-4">
            <Suzgec tur={tur} urunler={stok.urunler} deger={f} onDegis={(x) => setSuzgec((s) => ({ ...s, [tur]: x }))} />
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <Cipler secenekler={durumlar} deger={durum} onSec={setDurum} etiket="Stok durumu" />
              <div className="flex items-center gap-2">
                {(Object.values(f).some(Boolean) || ara) && <Dugme boyut="kucuk" tur="sade" onClick={() => (setSuzgec((s) => ({ ...s, [tur]: {} })), setAra(''))}>Temizle</Dugme>}
                <Arama deger={ara} onDegis={setAra} yer="Marka, model, stok kodu" />
              </div>
            </div>
          </div>
          <Kart govde="">
            {gorunen.length ? (
              <>
                {stok.coklu ? <SubeTablosu urunler={parca} stok={stok} sube={sube} ac={(u) => git(`/stok?t=${tur}&ac=${u.id}`)} /> : <TekTablo urunler={parca} sube={sube} ac={(u) => git(`/stok?t=${tur}&ac=${u.id}`)} />}
                {dahaFazla}
              </>
            ) : (
              <Bos baslik="Bu süzgece uyan ürün yok" metin="Süzgeçlerden birini kaldırıp yeniden bakın." />
            )}
          </Kart>
        </>
      )}
      <UrunPenceresi id={acik} stok={stok} sube={sube} kapat={() => git(`/stok?t=${tur}`)} />
      {yeni && <UrunFormu ilkTur={tur} kapat={() => setYeni(false)} />}
    </>
  )
}

const Adet = ({ k, kalin }) => {
  const n = k?.adet ?? 0
  return <span className={`tnum ${n === 0 ? 'text-silik' : azaldiMi(k) ? 'font-medium text-uyari' : kalin ? 'font-semibold' : ''}`}>{n === 0 ? '—' : sayi(n)}</span>
}

/** Tek şubeli firma: adet, raf, üretim tarihi */
function TekTablo({ urunler, sube, ac }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] text-[13.5px]">
        <thead>
          <tr className="border-b border-cizgi text-left text-[12px] text-soluk">
            <th className="px-5 py-2.5 font-medium">Ürün</th>
            <th className="px-3 py-2.5 font-medium">Raf</th>
            <th className="px-3 py-2.5 font-medium">DOT</th>
            <th className="px-3 py-2.5 text-right font-medium">Satış fiyatı</th>
            <th className="px-5 py-2.5 text-right font-medium">Stok</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-cizgi">
          {urunler.map((u) => {
            const k = u.subeler.get(sube?.id)
            return (
              <tr key={u.id} onClick={() => ac(u)} className="cursor-pointer hover:bg-zemin">
                <td className="px-5 py-3"><UrunHucre u={u} ac={ac} /></td>
                <td className="tnum px-3 py-3 text-yazi-2">{k?.raf ?? <span className="text-silik">—</span>}</td>
                <td className="tnum px-3 py-3 text-yazi-2">{k?.dot ?? <span className="text-silik">—</span>}</td>
                <td className="tnum px-3 py-3 text-right">{para(u.fiyat)}</td>
                <td className="px-5 py-3 text-right">{k?.adet ? <span className={azaldiMi(k) ? 'text-uyari' : ''}><span className="tnum font-semibold">{k.adet}</span>{azaldiMi(k) && <span className="text-[12px]"> · azaldı</span>}</span> : <Rozet ton="kotu">Bitti</Rozet>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const UrunHucre = ({ u, ac }) => (
  <button type="button" onClick={(e) => (e.stopPropagation(), ac(u))} className="block min-w-0 text-left">
    <span className="block font-medium">{urunAdi(u)}</span>
    <span className="block text-[12.5px] text-soluk">{urunAlt(u)} · <span className="tnum">{u.kod}</span></span>
  </button>
)

/** Çok şubeli firma: her şubenin adedi yan yana; seçili şube öne alınır */
function SubeTablosu({ urunler, stok, sube, ac }) {
  const sirali = [sube, ...stok.subeler.filter((s) => s.id !== sube?.id)].filter(Boolean)
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[58rem] text-[13.5px]">
        <thead>
          <tr className="border-b border-cizgi text-left text-[12px] text-soluk">
            <th className="sticky left-0 bg-yuzey px-5 py-2.5 font-medium max-sm:static">Ürün</th>
            <th className="px-3 py-2.5 text-right font-medium">Satış fiyatı</th>
            {sirali.map((s, i) => (
              <th key={s.id} className={`px-3 py-2.5 text-right font-medium ${i === 0 ? 'bg-yuzey-2 text-yazi' : ''}`}>{s.ad}</th>
            ))}
            <th className="px-5 py-2.5 text-right font-medium">Toplam</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-cizgi">
          {urunler.map((u) => (
            <tr key={u.id} onClick={() => ac(u)} className="group cursor-pointer hover:bg-zemin">
              <td className="sticky left-0 bg-yuzey px-5 py-3 group-hover:bg-zemin max-sm:static"><UrunHucre u={u} ac={ac} /></td>
              <td className="tnum px-3 py-3 text-right text-yazi-2">{para(u.fiyat)}</td>
              {sirali.map((s, i) => (
                <td key={s.id} className={`px-3 py-3 text-right ${i === 0 ? 'bg-yuzey-2' : ''}`}><Adet k={u.subeler.get(s.id)} kalin={i === 0} /></td>
              ))}
              <td className="tnum px-5 py-3 text-right font-medium">{sayi(u.toplam)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------------------------------------------ ürün */
function UrunPenceresi({ id, stok, sube, kapat }) {
  const { kullanici, veri } = useOturum()
  const u = stok.urunler.find((x) => x.id === id)
  const maliGorur = ['yonetici', 'muhasebe'].includes(kullanici.rol)
  const maliyet = useListe(id && maliGorur ? 'urun_maliyetleri' : null, { esit: { urun_id: id ?? '' }, sirala: null, limit: 1 })
  const hareket = useListe(id ? 'stok_hareketleri' : null, { esit: { urun_id: id ?? '' }, sec: '*, personel:profiller!yapan(id,ad)', limit: 12 })
  const [islem, setIslem] = useState(null) // { tur: 'iste', kaynak } | { tur: 'stok' }
  const [duzenle, setDuzenle] = useState(false)
  useEffect(() => setIslem(null), [id])
  if (!id) return null
  const alis = Number(maliyet.veri?.[0]?.alis ?? 0)
  const sirali = u && [sube, ...stok.subeler.filter((s) => s.id !== sube?.id)].filter(Boolean)
  const enCok = u && Math.max(1, ...stok.subeler.map((s) => adetOf(u, s.id)))
  const k = u?.subeler.get(sube?.id)
  const yonetir = stok.hepsi || sube?.id === stok.benim?.id

  return (
    <Pencere
      acik
      kapat={kapat}
      genis
      baslik={u ? urunAdi(u) : 'Ürün'}
      ust={u && `${u.kod} · ${TURLER[u.tur].ad}`}
      alt={
        u && (
          <>
            {kullanici.rol === 'yonetici' && <Dugme ikon="kalem" className="mr-auto" onClick={() => setDuzenle(true)}>Düzenle</Dugme>}
            {yonetir && kullanici.rol !== 'muhasebe' && <Dugme onClick={() => setIslem({ tur: 'stok' })}>Giriş ya da sayım</Dugme>}
            <Dugme tur="ana" onClick={() => git(`/satislar?yeni=1&urun=${u.id}`)} disabled={!k?.adet || kullanici.rol === 'atolye'}>Satış yap</Dugme>
          </>
        )
      }
    >
      {u && (
        <div className="space-y-6">
          {stok.coklu ? (
            <section>
              <h3 className="mb-2 text-[13.5px] font-semibold">Şubelerdeki stok <span className="tnum font-normal text-soluk">· toplam {sayi(u.toplam)}</span></h3>
              <ul className="divide-y divide-cizgi overflow-hidden rounded-xl border border-cizgi">
                {sirali.map((s) => {
                  const st = u.subeler.get(s.id)
                  const n = st?.adet ?? 0
                  const secili = s.id === sube?.id
                  return (
                    <li key={s.id} className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 ${secili ? 'bg-yuzey-2' : ''}`}>
                      <span className="w-32 shrink-0">
                        <span className={`block text-[13.5px] ${secili ? 'font-semibold' : ''}`}>{s.ad}</span>
                        <span className="tnum block text-[12px] text-soluk">{st?.raf ? `raf ${st.raf}` : ' '}{st?.dot ? ` · DOT ${st.dot}` : ''}</span>
                      </span>
                      <span className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-cizgi" aria-hidden="true">
                        <span className={`block h-full rounded-full ${secili ? 'bg-yazi' : 'bg-silik'}`} style={{ width: `${(n / enCok) * 100}%` }} />
                      </span>
                      <span className={`tnum w-14 text-right text-[15px] font-medium ${n === 0 ? 'text-kotu' : ''}`}>{n || 'yok'}</span>
                      <span className="w-[5.5rem] text-right">
                        {!secili && n > 0 && yonetir && <Dugme boyut="kucuk" onClick={() => setIslem({ tur: 'iste', kaynak: s })}>Buraya iste</Dugme>}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : (
            <section className="grid grid-cols-3 gap-3">
              {[['Stokta', k?.adet ? `${k.adet} adet` : 'Yok'], ['Raf', k?.raf ?? '—'], [u.tur === 'lastik' ? 'DOT' : 'Alt sınır', u.tur === 'lastik' ? (k?.dot ?? '—') : (k?.min_adet ?? 0)]].map(([a, b]) => (
                <div key={a} className="rounded-xl border border-cizgi px-4 py-3">
                  <p className="text-[12.5px] text-soluk">{a}</p>
                  <p className="tnum mt-1 font-display text-[20px] font-medium">{b}</p>
                </div>
              ))}
            </section>
          )}

          {islem?.tur === 'iste' && <IsteFormu u={u} kaynak={islem.kaynak} hedef={sube} kapat={() => setIslem(null)} />}
          {islem?.tur === 'stok' && <StokFormu u={u} sube={sube} coklu={stok.coklu} simdi={k?.adet ?? 0} kapat={() => setIslem(null)} veri={veri} />}

          <Bilgiler
            satirlar={[
              ['Satış fiyatı', `${para(u.fiyat)} (KDV dahil)`],
              ...(maliGorur && alis ? [['Alış fiyatı', `${para(alis)} + KDV · kâr payı %${Math.round((1 - alis / (u.fiyat / (1 + u.kdv / 100))) * 100)}`]] : []),
              ...(u.tur === 'lastik' ? [['Ebat', u.ebat], ['Mevsim', MEVSIMLER[u.mevsim]], ['Araç', SINIFLAR[u.sinif]], ['Yük ve hız', u.yuk_hiz]] : []),
              ...(u.tur === 'aku' ? [['Kapasite', `${u.ah} Ah`], ['Marş gücü', u.cca ? `${u.cca} A (EN)` : null], ['Tip', AKU_TIPLERI[u.aku_tipi]]] : []),
              ...(u.tur === 'jant' ? [['Çap', `${sayi(u.jant_inc)} inç`], ['Bijon', u.bijon], ['Malzeme', MALZEMELER[u.malzeme]]] : []),
            ]}
          />

          <section>
            <h3 className="mb-1 text-[13.5px] font-semibold">Son hareketler</h3>
            {hareket.veri?.length ? (
              <ul className="divide-y divide-cizgi">
                {hareket.veri.map((h) => (
                  <li key={h.id} className="flex items-baseline gap-3 py-2 text-[13px]">
                    <span className="w-24 shrink-0 text-soluk">{goreli(h.olusturma)}</span>
                    <span className="min-w-0 flex-1">{HAREKET[h.tur]}{stok.coklu && <span className="text-soluk"> · {stok.ad(h.sube_id)}</span>}{h.aciklama && <span className="text-soluk"> · {h.aciklama}</span>}</span>
                    <span className="tnum font-medium">{h.adet > 0 ? `+${h.adet}` : h.adet}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-soluk">Kayıtlı hareket yok.</p>
            )}
          </section>
          {duzenle && <UrunFormu kayit={u} alis={alis} maliyetId={maliyet.veri?.[0]?.id} kapat={() => setDuzenle(false)} />}
        </div>
      )}
    </Pencere>
  )
}

function IsteFormu({ u, kaynak, hedef, kapat }) {
  const { veri } = useOturum()
  const enFazla = adetOf(u, kaynak.id)
  const [adet, setAdet] = useState(String(Math.min(4, enFazla)))
  const [not, setNot] = useState('')
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const n = sayiOku(adet)
  const gecerli = Number.isInteger(n) && n > 0 && n <= enFazla
  const gonder = async () => {
    setBekle(true)
    setHata(null)
    try {
      const t = await veri.cagir('transfer_iste', { p_urun: u.id, p_kaynak: kaynak.id, p_hedef: hedef.id, p_adet: n, p_not: not })
      bildir(`${t.kod}: ${kaynak.ad} şubesinden ${n} adet istendi`)
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
      setBekle(false)
    }
  }
  return (
    <section className="space-y-3 rounded-xl border border-yazi p-4">
      <h3 className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">{kaynak.ad} <Ikon ad="sag" className="size-3.5" /> {hedef.ad}</h3>
      {hata && <HataKutusu metin={hata} />}
      <div className="grid gap-3 sm:grid-cols-[7rem_minmax(0,1fr)]">
        <Alan etiket="Adet" hata={adet && !gecerli ? `1–${enFazla}` : null}><input className="girdi tnum" inputMode="numeric" value={adet} onChange={(e) => setAdet(e.target.value)} autoFocus /></Alan>
        <Alan etiket="Not"><input className="girdi" value={not} onChange={(e) => setNot(e.target.value)} placeholder="Ör. Müşteri yarın 10.00’da gelecek" maxLength={200} /></Alan>
      </div>
      <div className="flex gap-2">
        <Dugme tur="ana" disabled={!gecerli || bekle} onClick={gonder}>İste</Dugme>
        <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
      </div>
    </section>
  )
}

function StokFormu({ u, sube, coklu, simdi, kapat, veri }) {
  const [f, setF] = useState({ tur: 'giris', adet: '', aciklama: '' })
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const n = sayiOku(f.adet)
  const gecerli = Number.isInteger(n) && n >= 0 && (f.tur === 'sayim' || n > 0) && (f.tur !== 'cikis' || n <= simdi)
  const sonra = !gecerli ? null : f.tur === 'giris' ? simdi + n : f.tur === 'cikis' ? simdi - n : n
  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      await veri.cagir('stok_isle', { p_urun: u.id, p_sube: sube.id, p_tur: f.tur, p_adet: n, p_aciklama: f.aciklama })
      bildir(`Stok güncellendi: ${sonra} adet`)
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
      setBekle(false)
    }
  }
  return (
    <section className="space-y-3 rounded-xl border border-yazi p-4">
      <h3 className="text-[14px] font-semibold">Stok girişi ya da sayım{coklu && ` · ${sube.ad}`}</h3>
      {hata && <HataKutusu metin={hata} />}
      <Secenek etiket="Ne yapıldı" secenekler={[['giris', 'Mal geldi'], ['cikis', 'Çıkış yapıldı'], ['sayim', 'Sayıldı']]} deger={f.tur} onSec={(tur) => setF((x) => ({ ...x, tur }))} />
      <div className="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <Alan etiket={f.tur === 'sayim' ? 'Sayılan adet' : 'Adet'} ipucu={sonra == null ? `Şu an ${simdi}` : `${simdi} → ${sonra}`}><input className="girdi tnum" inputMode="numeric" value={f.adet} onChange={(e) => setF((x) => ({ ...x, adet: e.target.value }))} autoFocus /></Alan>
        <Alan etiket="Açıklama"><input className="girdi" value={f.aciklama} onChange={(e) => setF((x) => ({ ...x, aciklama: e.target.value }))} placeholder="Ör. irsaliye no, hasarlı" maxLength={200} /></Alan>
      </div>
      <div className="flex gap-2">
        <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme>
        <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
      </div>
    </section>
  )
}
