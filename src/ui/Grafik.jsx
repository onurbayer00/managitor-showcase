/* Tek seriden çubuk grafik. Son çubuk koyu, diğerleri gri; üzerine gelince değer görünür. */

import { useState } from 'react'

/** yukseklik: Tailwind sınıfı, ekrana göre değişebilir (ör. 'h-[140px] lg:h-[236px]') */
export default function CubukGrafik({ veriler, birim = '', bicimle, yukseklik = 'h-[132px]', ozet }) {
  const yaz = (n) => (bicimle ? bicimle(n) : `${n}${birim}`)
  const [secili, setSecili] = useState(null)
  const enBuyuk = Math.max(1, ...veriler.map((v) => v.deger))
  return (
    <figure>
      <div className={`relative flex items-end gap-[3px] sm:gap-1.5 ${yukseklik}`} onMouseLeave={() => setSecili(null)}>
        {veriler.map((v, i) => {
          const son = v.vurgu ?? i === veriler.length - 1
          // Çubuk boyu kutunun yüksekliğine oranlı; üstte ipucu için 22px pay
          const h = v.deger ? `max(4px, calc((100% - 22px) * ${v.deger / enBuyuk}))` : '2px'
          return (
            <div
              key={v.anahtar}
              className="group relative flex h-full flex-1 cursor-default items-end"
              onMouseEnter={() => setSecili(i)}
              onFocus={() => setSecili(i)}
              onBlur={() => setSecili(null)}
              tabIndex={0}
              aria-label={`${v.uzun ?? v.etiket}: ${yaz(v.deger)}`}
            >
              <div className={`w-full rounded-t-[4px] transition-colors ${son ? 'bg-yazi' : secili === i ? 'bg-silik' : 'bg-cizgi-2'}`} style={{ height: h }} />
              {secili === i && (
                <div className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-md bg-yazi px-2 py-1 text-[12px] text-white ${i > veriler.length - 4 ? 'right-0' : i < 3 ? 'left-0' : 'left-1/2 -translate-x-1/2'}`} style={{ bottom: `calc(${h} + 6px)` }}>
                  {v.uzun ?? v.etiket} · <span className="tnum font-medium">{yaz(v.deger)}</span>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex gap-[3px] border-t border-cizgi pt-1.5 sm:gap-1.5" aria-hidden="true">
        {veriler.map((v, i) => (
          <span key={v.anahtar} className={`tnum flex-1 text-center text-[10.5px] text-soluk ${i % 2 && i !== veriler.length - 1 ? 'max-sm:invisible' : ''}`}>
            {v.etiket}
          </span>
        ))}
      </div>
      {ozet && <figcaption className="sr-only">{ozet}</figcaption>}
    </figure>
  )
}
