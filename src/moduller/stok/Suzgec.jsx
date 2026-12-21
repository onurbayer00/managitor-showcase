/* Türe göre ayrıntılı ürün süzgeci: lastikte ebat, jant, mevsim…; aküde Ah ve marş gücü; jantta çap ve bijon. */

import { useMemo } from 'react'
import { SUZGECLER, suzgecSecenekleri } from './urun-kurallar'

export default function Suzgec({ tur, urunler, deger, onDegis, dar = false }) {
  const turunkiler = useMemo(() => urunler.filter((u) => u.tur === tur), [urunler, tur])
  return (
    <div className={`grid grid-cols-2 gap-2.5 sm:grid-cols-3 ${dar ? 'lg:grid-cols-5' : 'xl:grid-cols-5'}`}>
      {SUZGECLER[tur].map((sz) => (
        <label key={sz.id} className="block min-w-0">
          <span className="mb-1 block text-[12px] text-soluk">{sz.ad}</span>
          {sz.yaz ? (
            <input className="girdi tnum h-9 text-[13.5px]" value={deger[sz.id] ?? ''} onChange={(e) => onDegis({ ...deger, [sz.id]: e.target.value })} placeholder={sz.yaz} autoComplete="off" />
          ) : (
            <select className="girdi h-9 text-[13.5px]" value={deger[sz.id] ?? ''} onChange={(e) => onDegis({ ...deger, [sz.id]: e.target.value })}>
              <option value="">Hepsi</option>
              {suzgecSecenekleri(sz, turunkiler).map((o) => (
                <option key={o.deger} value={o.deger}>{o.ad}</option>
              ))}
            </select>
          )}
        </label>
      ))}
    </div>
  )
}
