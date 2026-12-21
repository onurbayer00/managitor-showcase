/* Tıklanabilir satırlı liste: masaüstünde tablo gibi sütunlu, telefonda kart gibi alt alta. */
import { useEffect, useState } from 'react'

/** Uzun listeyi parça parça gösterir: ilk `adim` satır, gerisi "Daha fazla göster" ile. Süzgeç değişince başa döner. */
export function useParca(liste, adim = 50) {
  const [n, setN] = useState(adim)
  const uzunluk = liste.length
  useEffect(() => setN(adim), [uzunluk, adim])
  const kalan = uzunluk - n
  const dugme =
    kalan > 0 ? (
      <button type="button" onClick={() => setN((x) => x + adim)} className="block w-full border-t border-cizgi px-5 py-3 text-center text-[13px] font-medium text-soluk transition-colors hover:bg-zemin hover:text-yazi">
        Daha fazla göster <span className="tnum font-normal text-silik">· {kalan} kayıt daha</span>
      </button>
    ) : null
  return [liste.slice(0, n), dugme]
}

export function ListeBaslik({ sutunlar, izgara }) {
  return (
    <div className={`hidden gap-4 border-b border-cizgi px-5 py-2.5 text-[12px] font-medium text-soluk md:grid ${izgara}`} aria-hidden="true">
      {sutunlar.map((s, i) => (
        <span key={i} className={s.sag ? 'text-right' : ''}>
          {s.ad ?? s}
        </span>
      ))}
    </div>
  )
}

export function ListeSatir({ izgara, onClick, children, secili }) {
  return (
    <li>
      <button type="button" onClick={onClick} className={`grid w-full items-center gap-x-4 gap-y-1 px-5 py-3 text-left transition-colors hover:bg-zemin md:py-3.5 ${secili ? 'bg-zemin' : ''} ${izgara}`}>
        {children}
      </button>
    </li>
  )
}

export function Liste({ children }) {
  return <ul className="divide-y divide-cizgi">{children}</ul>
}
