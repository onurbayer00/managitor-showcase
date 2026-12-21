/* Lastik oteli etiketi: 100 × 60 mm, etiket yazıcısı ya da A4'e yazdırılır. */

import { useEffect } from 'react'
import { useOturum, useKayit } from '../../lib/oturum'
import { tarih } from '../../lib/bicim'
import { Dugme, HataKutusu, Yukleniyor } from '../../ui/parcalar'
import { MEVSIM } from './LastikOteli'

export default function LastikEtiket({ id }) {
  const { firma } = useOturum()
  const { veri: x, hata, yukleniyor } = useKayit('lastik_oteli', id, '*, musteri:musteriler(id,ad)')
  useEffect(() => {
    if (x) document.title = `${x.kod} · etiket`
  }, [x])
  if (yukleniyor) return <Yukleniyor />
  if (hata) return <div className="p-6"><HataKutusu metin={hata} /></div>
  return (
    <div className="min-h-dvh bg-zemin p-6 print:bg-white print:p-0">
      <style>{'@media print { @page { size: 100mm 60mm; margin: 0 } }'}</style>
      <div className="yazdirma mb-4 flex justify-center gap-2">
        <Dugme tur="sade" onClick={() => window.close()}>Kapat</Dugme>
        <Dugme tur="ana" ikon="yazdir" onClick={() => window.print()}>Yazdır</Dugme>
      </div>
      <div className="mx-auto flex h-[60mm] w-[100mm] flex-col justify-between border border-yazi bg-white p-[4mm] text-yazi print:border-0">
        <div className="flex items-start justify-between">
          <p className="tnum font-display text-[30px] font-semibold leading-none tracking-[-0.02em]">{x.kod}</p>
          <p className="text-right text-[9px] leading-tight">
            {firma.ad}
            <br />
            Raf <span className="tnum text-[14px] font-semibold">{x.raf ?? '—'}</span>
          </p>
        </div>
        <div>
          <p className="tnum font-display text-[20px] font-semibold">{x.plaka}</p>
          <p className="truncate text-[11px]">{x.musteri?.ad}</p>
        </div>
        <div className="flex items-end justify-between border-t border-yazi pt-[2mm] text-[10.5px]">
          <span>
            <span className="tnum font-semibold">{x.ebat}</span> · {x.adet} adet · {MEVSIM[x.mevsim]}
            {x.jantli ? ' · jantlı' : ''}
          </span>
          <span>{tarih(x.giris_tarihi)}</span>
        </div>
      </div>
    </div>
  )
}
