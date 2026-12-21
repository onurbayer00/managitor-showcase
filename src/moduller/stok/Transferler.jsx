/* Şubeler arası ürün isteği: istendi → yolda (gönderen şubenin stoğundan düşer) → teslim (isteyen şubeye eklenir). */

import { useState } from 'react'
import { useOturum, useListe } from '../../lib/oturum'
import { goreli, hataMetni } from '../../lib/bicim'
import { Bos, Dugme, HataKutusu, Kart, Rozet, Yukleniyor, bildir } from '../../ui/parcalar'
import Ikon from '../../ui/Ikon'
import { urunAdi } from './urun-kurallar'
import { adetOf } from './stok-veri'

export const TRANSFER_DURUM = {
  istendi: { ad: 'İstendi', ton: 'koyu' },
  yolda: { ad: 'Yolda', ton: 'uyari' },
  teslim: { ad: 'Teslim alındı', ton: 'iyi' },
  red: { ad: 'Gönderilmedi', ton: 'kotu' },
  iptal: { ad: 'Vazgeçildi', ton: 'cizgi' },
}

export default function Transferler({ stok }) {
  const { veri } = useOturum()
  const l = useListe('transferler', { limit: 200, sec: '*, kisi:profiller!isteyen(id,ad)' })
  const [bekle, setBekle] = useState(null)
  if (l.hata) return <HataKutusu metin={l.hata} />
  if (l.yukleniyor) return <Kart govde=""><Yukleniyor /></Kart>
  const gorur = (subeId) => stok.hepsi || stok.benim?.id === subeId
  const ilerlet = async (t, durum, mesaj) => {
    setBekle(t.id)
    try {
      await veri.cagir('transfer_ilerlet', { p_id: t.id, p_durum: durum })
      bildir(mesaj)
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    } finally {
      setBekle(null)
    }
  }
  const satir = (t) => {
    const u = stok.urunler.find((x) => x.id === t.urun_id)
    const kaynak = stok.ad(t.kaynak_id), hedef = stok.ad(t.hedef_id)
    return (
      <li key={t.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4">
        <span className="min-w-0 flex-1 basis-72">
          <span className="block text-[14px] font-medium"><span className="tnum">{t.adet}</span> adet {u ? urunAdi(u) : 'ürün'}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-yazi-2">{kaynak} <Ikon ad="sag" className="size-3 text-soluk" /> {hedef}</span>
          <span className="mt-0.5 block text-[12.5px] text-soluk">{t.kod} · {goreli(t.olusturma)}{t.kisi && ` · ${t.kisi.ad}`}{t.notu && ` · ${t.notu}`}</span>
        </span>
        <Rozet ton={TRANSFER_DURUM[t.durum].ton}>{TRANSFER_DURUM[t.durum].ad}</Rozet>
        <span className="flex gap-2">
          {t.durum === 'istendi' && gorur(t.kaynak_id) && (
            <>
              <Dugme boyut="kucuk" disabled={bekle === t.id || (u && adetOf(u, t.kaynak_id) < t.adet)} onClick={() => ilerlet(t, 'yolda', `${hedef} şubesine gönderildi; ${kaynak} stoğundan düştü`)}>Gönder</Dugme>
              <Dugme boyut="kucuk" tur="sade" disabled={bekle === t.id} onClick={() => ilerlet(t, 'red', 'Gönderilemeyeceği bildirildi')}>Gönderemeyiz</Dugme>
            </>
          )}
          {t.durum === 'istendi' && !gorur(t.kaynak_id) && gorur(t.hedef_id) && <Dugme boyut="kucuk" tur="sade" disabled={bekle === t.id} onClick={() => ilerlet(t, 'iptal', 'İstekten vazgeçildi')}>Vazgeç</Dugme>}
          {t.durum === 'yolda' && gorur(t.hedef_id) && <Dugme boyut="kucuk" disabled={bekle === t.id} onClick={() => ilerlet(t, 'teslim', `Teslim alındı; ${hedef} stoğuna eklendi`)}>Teslim al</Dugme>}
        </span>
      </li>
    )
  }
  const ilgili = (l.veri ?? []).filter((t) => gorur(t.kaynak_id) || gorur(t.hedef_id))
  const acik = ilgili.filter((t) => ['istendi', 'yolda'].includes(t.durum))
  const biten = ilgili.filter((t) => !['istendi', 'yolda'].includes(t.durum))
  return (
    <div className="space-y-5">
      <Kart baslik="Bekleyenler" govde="">
        {acik.length ? <ul className="divide-y divide-cizgi">{acik.map(satir)}</ul> : <Bos baslik="Bekleyen ürün yok" metin="Başka şubeden ürün istemek için stokta ürünü açıp “Buraya iste” düğmesine basın." />}
      </Kart>
      {biten.length > 0 && <Kart baslik="Tamamlananlar" govde=""><ul className="divide-y divide-cizgi">{biten.slice(0, 30).map(satir)}</ul></Kart>}
    </div>
  )
}
