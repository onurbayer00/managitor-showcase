/* Ürünler + şube stokları tek listede: her üründe şube başına adet ve toplam. */

import { useMemo } from 'react'
import { useListe } from '../../lib/oturum'
import { useSubeler } from '../../lib/sube'

export function useStok(etkin = true) {
  const s = useSubeler()
  const u = useListe(etkin ? 'urunler' : null, { esit: { aktif: true }, sirala: null, limit: 20000 })
  const st = useListe(etkin ? 'stok' : null, { sirala: null, limit: 100000 })
  const urunler = useMemo(() => {
    const h = new Map()
    for (const x of st.veri ?? []) (h.get(x.urun_id) ?? h.set(x.urun_id, new Map()).get(x.urun_id)).set(x.sube_id, x)
    return (u.veri ?? [])
      .map((x) => {
        const subeler = h.get(x.id) ?? new Map()
        return { ...x, fiyat: Number(x.fiyat), subeler, toplam: [...subeler.values()].reduce((t, k) => t + k.adet, 0) }
      })
      .sort((a, b) => a.marka.localeCompare(b.marka, 'tr') || String(a.ebat ?? '').localeCompare(String(b.ebat ?? '')) || (a.ah ?? a.jant_inc ?? 0) - (b.ah ?? b.jant_inc ?? 0) || String(a.model ?? '').localeCompare(String(b.model ?? ''), 'tr'))
  }, [u.veri, st.veri])
  return { ...s, urunler, yukleniyor: s.yukleniyor || u.yukleniyor || st.yukleniyor, hata: u.hata ?? st.hata }
}

export const adetOf = (u, subeId) => u.subeler.get(subeId)?.adet ?? 0
/** Şubede azalan: alt sınırın altına inmiş (sıfır dahil) ama o şubede tutulan ürün */
export const azaldiMi = (k) => !!k && k.min_adet > 0 && k.adet < k.min_adet
