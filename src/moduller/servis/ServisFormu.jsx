/* Müşteriye verilen servis formu: yapılan işler, kontrol listesi, sonraki bakım. A4 yazdırılır. */

import { useEffect } from 'react'
import { useOturum, useKayit } from '../../lib/oturum'
import { para, sayi, tarih, telefonGoster } from '../../lib/bicim'
import { Dugme, HataKutusu, Yukleniyor } from '../../ui/parcalar'
import { hesapla } from '../teklifler/teklif-hesap'
import { KONTROL, KONTROL_SONUC } from './servis-kurallar'

export default function ServisFormu({ id }) {
  const { firma } = useOturum()
  const { veri: e, hata, yukleniyor } = useKayit('is_emirleri', id)
  useEffect(() => {
    if (e) document.title = `${e.kod} · Servis formu · ${firma.ad}`
  }, [e, firma.ad])
  if (yukleniyor) return <Yukleniyor />
  if (hata) return <div className="p-6"><HataKutusu metin={hata} /></div>
  const h = hesapla(e.kalemler, true)
  const kontroller = Object.entries(KONTROL).filter(([k]) => e.kontrol?.[k])
  return (
    <div className="min-h-dvh bg-zemin py-6 print:bg-white print:py-0">
      <div className="yazdirma mx-auto mb-4 flex max-w-[210mm] justify-end gap-2 px-4">
        <Dugme onClick={() => window.close()} tur="sade">Kapat</Dugme>
        <Dugme tur="ana" ikon="yazdir" onClick={() => window.print()}>Yazdır / PDF</Dugme>
      </div>
      <article className="mx-auto max-w-[210mm] bg-white px-[14mm] py-[14mm] text-[12.5px] leading-normal text-yazi shadow-[0_10px_40px_-20px_rgb(0_0_0/0.3)] print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-8 border-b-2 border-yazi pb-5">
          <div>
            <p className="font-display text-[20px] font-semibold tracking-[-0.02em]">{firma.ad}</p>
            {firma.unvan && <p className="mt-1 text-[11px] text-soluk">{firma.unvan}</p>}
            <p className="max-w-[60ch] text-[11.5px] text-soluk">{firma.adres}</p>
            <p className="text-[11.5px] text-soluk">{firma.telefon}</p>
          </div>
          <div className="flex flex-col items-end text-right">
            {firma.servis?.logo && <img src={firma.servis.logo} alt={firma.servis.marka} className="mb-2 h-9 w-auto" />}
            <p className="font-display text-[16px] font-semibold">Servis formu</p>
            <p className="mt-1 tnum text-[12px]">{e.kod}</p>
            <p className="text-[11.5px] text-soluk">{tarih(e.teslim_tarihi ?? e.olusturma)}</p>
          </div>
        </header>
        <section className="grid grid-cols-2 gap-x-10 gap-y-1 border-b border-cizgi py-5">
          {[['Müşteri', e.ad], ['Telefon', telefonGoster(e.telefon)], ['Plaka', e.plaka], ['Araç', [e.marka, e.model].filter(Boolean).join(' ')], ['Kilometre', e.km ? sayi(e.km) : null], ['Usta', e.teknisyen], ['İstenen iş', e.sikayet]].map(([k, d]) => (
            <div key={k} className={`flex gap-3 py-1 ${k === 'İstenen iş' ? 'col-span-2' : ''}`}><span className="w-24 shrink-0 text-soluk">{k}</span><span className="tnum">{d || '—'}</span></div>
          ))}
        </section>
        <table className="mt-5 w-full text-[12.5px]">
          <thead><tr className="border-b border-yazi text-left text-[11px] text-soluk"><th className="py-2 pr-3 font-semibold">Yapılan iş</th><th className="px-3 py-2 font-semibold">Parça no</th><th className="px-3 py-2 text-right font-semibold">Adet</th><th className="px-3 py-2 text-right font-semibold">Birim fiyat</th><th className="py-2 pl-3 text-right font-semibold">Tutar</th></tr></thead>
          <tbody className="divide-y divide-cizgi">
            {h.satirlar.map((k, i) => (
              <tr key={i}><td className="py-2.5 pr-3">{k.ad}</td><td className="tnum px-3 py-2.5 text-soluk">{k.parca_no ?? '—'}</td><td className="tnum px-3 py-2.5 text-right">{sayi(k.adet)} {k.birim}</td><td className="tnum px-3 py-2.5 text-right">{para(k.fiyat)}</td><td className="tnum py-2.5 pl-3 text-right">{para(k.tutar)}</td></tr>
            ))}
            {!h.satirlar.length && <tr><td colSpan={5} className="py-3 text-soluk">İşlem yazılmadı.</td></tr>}
          </tbody>
        </table>
        <p className="mt-3 flex justify-end gap-8 border-t border-yazi pt-2 text-[14px] font-semibold"><span>Toplam (KDV dahil)</span><span className="tnum">{para(h.toplam)}</span></p>
        {kontroller.length > 0 && (
          <section className="mt-7">
            <h2 className="mb-2 font-semibold">Kontrol listesi</h2>
            <ul className="grid grid-cols-2 gap-x-10">{kontroller.map(([k, ad]) => <li key={k} className="flex justify-between border-b border-cizgi py-1.5"><span>{ad}</span><span className={e.kontrol[k] === 'iyi' ? 'text-soluk' : 'font-semibold'}>{KONTROL_SONUC[e.kontrol[k]].ad}</span></li>)}</ul>
          </section>
        )}
        {(e.sonraki_bakim_km || e.sonraki_bakim_tarihi) && <p className="mt-6 rounded-md border border-cizgi px-4 py-3">Sonraki bakım: <span className="font-semibold">{[e.sonraki_bakim_km && `${sayi(e.sonraki_bakim_km)} km`, e.sonraki_bakim_tarihi && tarih(e.sonraki_bakim_tarihi)].filter(Boolean).join(' ya da ')}</span></p>}
        <footer className="mt-12 grid grid-cols-2 gap-10 text-[11.5px] text-soluk"><p className="border-t border-cizgi pt-2">Teslim eden</p><p className="border-t border-cizgi pt-2">Teslim alan</p></footer>
      </article>
    </div>
  )
}
