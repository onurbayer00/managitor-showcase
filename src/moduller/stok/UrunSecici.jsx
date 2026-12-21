/* Teklif ve satışta stoktan ürün seçme: tür (lastik, akü, jant), ayrıntılı süzgeç, şubedeki ve diğer şubelerdeki adet. */

import { useState } from 'react'
import { useOturum } from '../../lib/oturum'
import { deEki, para } from '../../lib/bicim'
import { Cipler, Dugme, Yukleniyor } from '../../ui/parcalar'
import { TURLER, suz, urunAdi, urunAlt, varsayilanAdet } from './urun-kurallar'
import { adetOf, useStok } from './stok-veri'
import Suzgec from './Suzgec'

/** onEkle(urun, adet) ; subeId: adedin gösterileceği şube; ilkSuzgec: { lastik: { ebat }, aku: { ah } } */
export default function UrunSecici({ onEkle, subeId, ilkTur, ilkSuzgec = {} }) {
  const { firma } = useOturum()
  const stok = useStok()
  const [tur, setTur] = useState(ilkTur ?? firma.urunTurleri[0])
  const [elle, setElle] = useState({})
  const [hepsi, setHepsi] = useState(false)
  const f = elle[tur] ?? ilkSuzgec[tur] ?? {}
  const sube = subeId ?? stok.varsayilan?.id
  if (stok.yukleniyor) return <Yukleniyor />
  const bulunan = suz(stok.urunler, tur, f).sort((a, b) => (adetOf(b, sube) > 0) - (adetOf(a, sube) > 0) || (b.toplam > 0) - (a.toplam > 0))
  const gosterilen = hepsi ? bulunan : bulunan.slice(0, 6)
  return (
    <div className="rounded-xl border border-cizgi bg-zemin">
      <div className="space-y-3 p-3.5">
        {firma.urunTurleri.length > 1 && <Cipler etiket="Ürün türü" secenekler={firma.urunTurleri.map((t) => ({ id: t, ad: TURLER[t].ad }))} deger={tur} onSec={setTur} />}
        <Suzgec dar tur={tur} urunler={stok.urunler} deger={f} onDegis={(x) => setElle((e) => ({ ...e, [tur]: x }))} />
      </div>
      <ul className="divide-y divide-cizgi border-t border-cizgi bg-yuzey">
        {gosterilen.map((u) => {
          const n = adetOf(u, sube)
          const baska = stok.coklu && n === 0 ? stok.subeler.filter((s) => s.id !== sube && adetOf(u, s.id) > 0).sort((a, b) => adetOf(u, b.id) - adetOf(u, a.id))[0] : null
          return (
            <li key={u.id} className="flex items-center gap-3 px-3.5 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium">{urunAdi(u)}</span>
                <span className="block truncate text-[12px] text-soluk">{urunAlt(u)}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="tnum block text-[13.5px]">{para(u.fiyat)}</span>
                <span className={`tnum block text-[12px] ${n ? 'text-iyi' : 'text-kotu'}`}>{n ? `stokta ${n}` : baska ? `${deEki(baska.ad)} ${adetOf(u, baska.id)}` : 'stokta yok'}</span>
              </span>
              <Dugme boyut="kucuk" ikon="arti" onClick={() => onEkle(u, varsayilanAdet(u))} aria-label={`${urunAdi(u)} ekle`}>Ekle</Dugme>
            </li>
          )
        })}
        {!bulunan.length && <li className="px-3.5 py-5 text-center text-[13px] text-soluk">Bu süzgece uyan ürün yok.</li>}
      </ul>
      {bulunan.length > 6 && (
        <button type="button" onClick={() => setHepsi((x) => !x)} className="block w-full rounded-b-xl border-t border-cizgi bg-yuzey px-3.5 py-2.5 text-center text-[12.5px] text-soluk hover:text-yazi">
          {hepsi ? 'Daha az göster' : `${bulunan.length - 6} ürün daha`}
        </button>
      )}
    </div>
  )
}
