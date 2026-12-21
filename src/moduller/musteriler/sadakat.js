/* Sadakat seviyesi: son 24 ayda işletmeye gelinen farklı gün sayısı.
   Sayılan: satış, gelinen randevu, akü testi, lastik oteli giriş ve teslimi, sipariş teslimi.
   Toplamları veritabanı çıkarır (musteri_ozeti). Seviye sınırları ve avantajlar firma ayarında (ayarlar.sadakat). */

import { useMemo } from 'react'
import { useOturum, useIslev } from '../../lib/oturum'
import { useFirmaAyar } from '../../lib/firma-ayar'

export const SADAKAT_AY = 24
const SABIT = [
  { id: 'altin', ad: 'Altın', ton: 'koyu' },
  { id: 'gumus', ad: 'Gümüş', ton: 'notr' },
  { id: 'bronz', ad: 'Bronz', ton: 'cizgi' },
]
export const seviyeler = (sadakat) => SABIT.map((s) => ({ ...s, ...sadakat[s.id] }))
export const seviyeBul = (liste, ziyaret) => liste.find((s) => ziyaret >= s.min) ?? null

/** → { harita: musteri_id → { ziyaret, seviye, son, harcama, satis }, liste: seviyeler, yukleniyor } */
export function useSadakat() {
  const { firma } = useOturum()
  const { ayar, yukleniyor: ayarYukleniyor } = useFirmaAyar()
  const acik = firma.paketler.includes('cekirdek')
  const o = useIslev(acik ? 'musteri_ozeti' : null, {}, ['satislar', 'randevular', 'aku_testleri', 'lastik_oteli', 'siparisler'])
  const ham = JSON.stringify(ayar.sadakat)
  return useMemo(() => {
    const liste = seviyeler(JSON.parse(ham))
    return { liste, yukleniyor: o.yukleniyor || ayarYukleniyor, hata: o.hata, harita: new Map((o.veri ?? []).map((x) => [x.musteri_id, { ...x, harcama: Number(x.harcama), seviye: seviyeBul(liste, x.ziyaret) }])) }
  }, [o.veri, o.yukleniyor, o.hata, ham, ayarYukleniyor])
}
