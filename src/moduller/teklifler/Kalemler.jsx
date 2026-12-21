/* Teklif ve satışın ortak kalem düzenleyicisi. Stoktan eklenen kalem ürününe bağlıdır (urun_id, grup);
   elle yazılan ya da fiyat listesinden seçilen kalem "hizmet" sayılır. */

import { useMemo, useState } from 'react'
import { para, sayi, sayiOku } from '../../lib/bicim'
import { Dugme } from '../../ui/parcalar'
import Ikon from '../../ui/Ikon'
import { ebatInc, urunAdi } from '../stok/urun-kurallar'

const bosKalem = () => ({ ad: '', adet: '1', birim: 'adet', fiyat: '', iskonto: '', kdv: 20 })
const yaziyaCevir = (k) => ({ ...k, adet: String(k.adet).replace('.', ','), fiyat: k.fiyat === '' ? '' : sayi(k.fiyat, 2), iskonto: k.iskonto ? String(k.iskonto).replace('.', ',') : '' })
const sayiyaCevir = (k) => ({
  ad: k.ad.trim(), adet: sayiOku(k.adet) ?? 0, birim: k.birim || 'adet', fiyat: sayiOku(k.fiyat) ?? 0, iskonto: Math.min(100, Math.max(0, sayiOku(k.iskonto) ?? 0)), kdv: Number(k.kdv),
  ...(k.urun_id ? { urun_id: k.urun_id, grup: k.grup, ...(k.inc ? { inc: k.inc } : {}) } : { grup: 'hizmet' }),
})

export function useKalemler(kayitli, taslak, fiyatlar) {
  const [kalemler, setKalemler] = useState(() => (kayitli?.length ? kayitli.map(yaziyaCevir) : taslak?.length ? taslak : [bosKalem()]))
  const dolu = kalemler.filter((k) => k.ad.trim())
  const hatali = dolu.some((k) => !(sayiOku(k.adet) > 0) || sayiOku(k.fiyat) == null || (k.urun_id && !Number.isInteger(sayiOku(k.adet))))
  return {
    kalemler,
    setKalemler,
    sayisal: dolu.map(sayiyaCevir),
    hatali,
    gecerli: dolu.length > 0 && !hatali,
    degis: (i, alan, deger) =>
      setKalemler((ks) =>
        ks.map((k, j) => {
          if (j !== i) return k
          // Adı değiştirilen kalem artık stoktaki ürün değildir
          const y = { ...k, [alan]: deger, ...(alan === 'ad' ? { urun_id: undefined, grup: undefined, inc: undefined } : {}) }
          // Fiyat listesindeki bir kalem yazıldıysa fiyatı doldur
          if (alan === 'ad' && !k.fiyat) {
            const f = fiyatlar.find((x) => x.ad.toLocaleLowerCase('tr') === deger.trim().toLocaleLowerCase('tr'))
            if (f) Object.assign(y, { fiyat: sayi(f.fiyat, 2), birim: f.birim, kdv: f.kdv })
          }
          return y
        }),
      ),
    listedenEkle: (id) => {
      const f = fiyatlar.find((x) => x.id === id)
      if (f) setKalemler((ks) => [...ks.filter((k) => k.ad.trim()), { ad: f.ad, adet: '1', birim: f.birim, fiyat: sayi(f.fiyat, 2), iskonto: '', kdv: f.kdv }])
    },
    urunEkle: (u, adet) =>
      setKalemler((ks) => {
        const i = ks.findIndex((k) => k.urun_id === u.id)
        if (i >= 0) return ks.map((k, j) => (j === i ? { ...k, adet: String((sayiOku(k.adet) ?? 0) + (u.tur === 'aku' ? 1 : 2)) } : k))
        return [...ks.filter((k) => k.ad.trim()), { urun_id: u.id, grup: u.tur, inc: u.tur === 'lastik' ? ebatInc(u.ebat) : undefined, ad: urunAdi(u), adet: String(adet), birim: 'adet', fiyat: sayi(u.fiyat, 2), iskonto: '', kdv: u.kdv }]
      }),
    sil: (i) => setKalemler((ks) => (ks.length > 1 ? ks.filter((_, j) => j !== i) : [bosKalem()])),
    bosEkle: () => setKalemler((ks) => [...ks, bosKalem()]),
    /** Stoktan seçilen ürünlere sadakat indirimi */
    indirimUygula: (oran) => setKalemler((ks) => ks.map((k) => (k.urun_id ? { ...k, iskonto: String(oran).replace('.', ',') } : k))),
  }
}

/** Lastik eklendiyse inçine uyan montaj kalemini önerir: "Lastik değişimi ve balans (13–16 inç)" */
function montajOnerisi(kalemler, fiyatlar) {
  const l = kalemler.find((k) => k.grup === 'lastik' && k.inc)
  if (!l) return null
  const f = fiyatlar.find((x) => {
    const a = x.ad.match(/(\d+)\s*[–-]\s*(\d+)\s*inç/)
    return a && /lastik/i.test(x.ad) && l.inc >= +a[1] && l.inc <= +a[2]
  })
  return f && !kalemler.some((k) => k.ad === f.ad) ? f : null
}

export function KalemListesi({ k: d, fiyatlar, seviye }) {
  const kategoriler = useMemo(() => [...new Set(fiyatlar.map((f) => f.kategori || 'Diğer'))], [fiyatlar])
  const oneri = montajOnerisi(d.kalemler, fiyatlar)
  const indirim = seviye?.indirim > 0 && d.kalemler.some((k) => k.urun_id && !sayiOku(k.iskonto)) ? seviye : null
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 className="text-[13.5px] font-semibold">Kalemler</h3>
        {fiyatlar.length > 0 && (
          <label className="w-full sm:w-72">
            <span className="sr-only">Fiyat listesinden ekle</span>
            <select className="girdi h-9 text-[13px]" value="" onChange={(e) => d.listedenEkle(e.target.value)}>
              <option value="">Fiyat listesinden ekle…</option>
              {kategoriler.map((kat) => (
                <optgroup key={kat} label={kat}>
                  {fiyatlar.filter((f) => (f.kategori || 'Diğer') === kat).map((f) => (
                    <option key={f.id} value={f.id}>{f.ad} · {para(f.fiyat)}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        )}
      </div>
      <datalist id="fiyat-kalemleri">{fiyatlar.map((f) => <option key={f.id} value={f.ad} />)}</datalist>
      <div className="hidden grid-cols-[minmax(0,1fr)_4.5rem_7.5rem_4.5rem_7rem_2.25rem] gap-2 text-[12px] font-medium text-soluk md:grid" aria-hidden="true">
        <span>Ürün / hizmet</span><span>Adet</span><span>Birim fiyat</span><span>İsk. %</span><span className="text-right">Tutar</span><span />
      </div>
      <ul className="space-y-2">
        {d.kalemler.map((k, i) => {
          const s = sayiyaCevir(k)
          const tutar = s.adet * s.fiyat * (1 - s.iskonto / 100)
          const no = i + 1
          return (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.25rem] gap-2 rounded-lg border border-cizgi p-2 md:grid-cols-[minmax(0,1fr)_4.5rem_7.5rem_4.5rem_7rem_2.25rem] md:items-center md:border-0 md:p-0">
              <input className="girdi col-span-4 md:col-span-1" list="fiyat-kalemleri" value={k.ad} onChange={(e) => d.degis(i, 'ad', e.target.value)} placeholder="Ör. 205/55 R16 kış lastiği" aria-label={`${no}. kalem adı`} title={k.ad || undefined} />
              <span className="text-[11.5px] text-soluk md:hidden" aria-hidden="true">Adet</span>
              <span className="text-[11.5px] text-soluk md:hidden" aria-hidden="true">Birim fiyat</span>
              <span className="col-span-2 text-[11.5px] text-soluk md:hidden" aria-hidden="true">İsk. %</span>
              <input className="girdi tnum text-right" inputMode="decimal" value={k.adet} onChange={(e) => d.degis(i, 'adet', e.target.value)} aria-label={`${no}. kalem adet`} />
              <input className="girdi tnum text-right" inputMode="decimal" value={k.fiyat} onChange={(e) => d.degis(i, 'fiyat', e.target.value)} placeholder="0,00" aria-label={`${no}. kalem birim fiyat`} />
              <input className="girdi tnum text-right md:order-none" inputMode="decimal" value={k.iskonto} onChange={(e) => d.degis(i, 'iskonto', e.target.value)} placeholder="0" aria-label={`${no}. kalem iskonto yüzdesi`} />
              <span className="tnum col-span-3 self-center text-[13.5px] md:col-span-1 md:text-right">{k.ad.trim() ? para(tutar) : ''}</span>
              <button type="button" onClick={() => d.sil(i)} className="grid size-9 place-items-center rounded-lg text-soluk hover:bg-yuzey-2 hover:text-kotu" aria-label={`${no}. kalemi sil`}>
                <Ikon ad="cop" />
              </button>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Dugme boyut="kucuk" ikon="arti" onClick={d.bosEkle}>Kalem ekle</Dugme>
        {oneri && <Dugme boyut="kucuk" ikon="arti" onClick={() => d.listedenEkle(oneri.id)}>{oneri.ad} · {para(oneri.fiyat)}</Dugme>}
        {indirim && <Dugme boyut="kucuk" onClick={() => d.indirimUygula(indirim.indirim)}>{indirim.ad} müşteri: ürünlere %{sayi(indirim.indirim)} uygula</Dugme>}
      </div>
      {d.hatali && <p className="text-[12.5px] text-kotu">Her kalemde adet ve birim fiyat olmalı.</p>}
    </section>
  )
}
