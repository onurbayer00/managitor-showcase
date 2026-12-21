/* Müşteri + araç: plakadan bul, yoksa oluştur. Akü testi, lastik oteli ve talepler ortak kullanır. */

import { useEffect, useState } from 'react'
import { useOturum } from '../../lib/oturum'
import { plakaDuzelt, telefonGoster, telefonTemizle } from '../../lib/bicim'
import { Alan } from '../../ui/parcalar'

export async function plakaIleBul(veri, plaka) {
  if (!plaka) return null
  const [a] = await veri.listele('araclar', { esit: { plaka }, sec: '*, musteri:musteriler(id,ad,telefon,tur)', sirala: null, limit: 1 })
  return a ?? null
}

/** Varsa kullanır, yoksa oluşturur. → { musteri_id, arac_id } */
export async function musteriAracHazirla(veri, { plaka, ad, telefon, marka, model }) {
  let arac = await plakaIleBul(veri, plaka)
  let musteri_id = arac?.musteri_id ?? null
  if (!musteri_id && ad?.trim()) {
    const mevcut = telefon ? (await veri.listele('musteriler', { esit: { telefon }, sirala: null, limit: 1 }))[0] : null
    musteri_id = mevcut?.id ?? (await veri.ekle('musteriler', { ad: ad.trim(), telefon: telefon || null })).id
  }
  if (plaka && !arac) arac = await veri.ekle('araclar', { plaka, musteri_id, marka: marka || null, model: model || null })
  else if (arac && !arac.musteri_id && musteri_id) await veri.guncelle('araclar', arac.id, { musteri_id })
  return { musteri_id, arac_id: arac?.id ?? null }
}

/**
 * Formlarda: plaka yazılınca kayıtlı araç ve müşteri bulunur; yoksa ad/telefon istenir.
 * Randevu ve teklifte plaka isteğe bağlıdır (plakaZorunlu: false), randevuda telefon zorunludur.
 */
export function useAracMusteri(ilk = {}, { plakaZorunlu = true, telefonZorunlu = false } = {}) {
  const { veri } = useOturum()
  const [d, setD] = useState({ plakaGirdi: ilk.plaka ?? '', ad: ilk.ad ?? '', telefonGirdi: ilk.telefon ? telefonGoster(ilk.telefon) : '', bulunan: null, arandi: false })
  const plaka = plakaDuzelt(d.plakaGirdi)
  const telefon = telefonTemizle(d.telefonGirdi)
  const ara = async () => {
    if (!plaka) return setD((x) => ({ ...x, bulunan: null, arandi: false }))
    const a = await plakaIleBul(veri, plaka)
    // Yazmaya devam edildiyse eski plakanın sonucu yazılmaz
    setD((x) => (plakaDuzelt(x.plakaGirdi) === plaka ? { ...x, bulunan: a, arandi: true } : x))
    return a
  }
  // Plaka tamamlanınca kutudan çıkmayı beklemeden aranır
  useEffect(() => {
    if (!plaka || d.arandi) return
    const t = setTimeout(ara, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plaka, d.arandi])
  // Başka sayfadan plakayla açıldıysa kayıtlı araç hemen bulunsun
  useEffect(() => {
    if (ilk.plaka) ara()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const hatalar = {
    plaka: d.plakaGirdi && !plaka ? 'Plaka biçimi: 35 ABC 123' : null,
    telefon: d.telefonGirdi && !telefon ? 'Telefon 10 haneli olmalı' : null,
  }
  const m = d.bulunan?.musteri
  const deger = { plaka, ad: m?.ad ?? d.ad.trim(), telefon: m?.telefon || telefon }
  const gecerli =
    (plakaZorunlu ? !!plaka : !d.plakaGirdi || !!plaka) && !hatalar.telefon && (!!d.bulunan?.musteri_id || d.ad.trim().length >= 2) && (!telefonZorunlu || !!deger.telefon)
  const sifirla = () => setD({ plakaGirdi: '', ad: '', telefonGirdi: '', bulunan: null, arandi: false })
  return { d, setD, plaka, telefon, ara, hatalar, gecerli, deger, sifirla, plakaZorunlu, telefonZorunlu }
}

export function AracMusteriAlanlari({ am }) {
  const { d, setD, ara, hatalar } = am
  const m = d.bulunan?.musteri
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Alan etiket="Plaka" zorunlu={am.plakaZorunlu} hata={hatalar.plaka}>
        <input
          className="girdi tnum uppercase"
          value={d.plakaGirdi}
          onChange={(e) => setD((x) => ({ ...x, plakaGirdi: e.target.value, bulunan: null, arandi: false }))}
          onBlur={ara}
          placeholder="35 ABC 123"
          autoComplete="off"
        />
      </Alan>
      <div className="flex items-end">
        {m ? (
          <p className="w-full rounded-lg bg-yuzey-2 px-3 py-2 text-[13px] leading-snug">
            <span className="font-medium">{m.ad}</span>
            <span className="text-soluk"> · {telefonGoster(m.telefon)}</span>
            {d.bulunan.marka && <span className="block text-soluk">{[d.bulunan.marka, d.bulunan.model].filter(Boolean).join(' ')}</span>}
          </p>
        ) : d.arandi ? (
          <p className="pb-2.5 text-[13px] text-soluk">{d.bulunan ? 'Araç kayıtlı, müşterisi yok.' : 'Yeni araç; müşteriyi yazın.'}</p>
        ) : null}
      </div>
      {m && !m.telefon && am.telefonZorunlu && (
        <Alan etiket="Telefon" zorunlu hata={hatalar.telefon} ipucu="Müşteri kartında telefon yok.">
          <input className="girdi tnum" inputMode="tel" value={d.telefonGirdi} onChange={(e) => setD((x) => ({ ...x, telefonGirdi: e.target.value }))} placeholder="0532 111 22 33" autoComplete="off" />
        </Alan>
      )}
      {!m && (
        <>
          <Alan etiket="Müşteri adı" zorunlu>
            <input className="girdi" value={d.ad} onChange={(e) => setD((x) => ({ ...x, ad: e.target.value }))} autoComplete="off" />
          </Alan>
          <Alan etiket="Telefon" zorunlu={am.telefonZorunlu} hata={hatalar.telefon}>
            <input className="girdi tnum" inputMode="tel" value={d.telefonGirdi} onChange={(e) => setD((x) => ({ ...x, telefonGirdi: e.target.value }))} placeholder="0532 111 22 33" autoComplete="off" />
          </Alan>
        </>
      )}
    </div>
  )
}
