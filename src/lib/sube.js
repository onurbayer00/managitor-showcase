/* Şubeler. Tek şubeli firmada şube hiçbir ekranda görünmez (coklu: false). */

import { useMemo } from 'react'
import { useOturum, useListe } from './oturum'

export function useSubeler() {
  const { firma, kullanici } = useOturum()
  const l = useListe(firma.paketler.includes('stok') ? 'subeler' : null, { esit: { aktif: true }, sirala: ['sira', true], limit: 200 })
  return useMemo(() => {
    const subeler = l.veri ?? []
    const benim = subeler.find((s) => s.id === kullanici?.sube_id) ?? null
    return {
      subeler,
      yukleniyor: l.yukleniyor,
      coklu: subeler.length > 1,
      benim,
      /** İşlem yapılacak şube: kendi şubesi, yoksa ilk şube */
      varsayilan: benim ?? subeler[0] ?? null,
      /** Bütün şubeleri yönetir mi (yönetici, muhasebe ya da şubesi atanmamış) */
      hepsi: !benim || ['yonetici', 'muhasebe'].includes(kullanici?.rol),
      ad: (id) => subeler.find((s) => s.id === id)?.ad ?? '—',
    }
  }, [l.veri, l.yukleniyor, kullanici])
}
