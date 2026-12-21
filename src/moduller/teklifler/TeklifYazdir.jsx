/* Müşteriye verilen fiyat teklifi: A4, yazdırılır ya da PDF olarak kaydedilir. */

import { useEffect } from 'react'
import { useOturum, useKayit } from '../../lib/oturum'
import { para, sayi, tarih, telefonGoster } from '../../lib/bicim'
import { Dugme, HataKutusu, Yukleniyor } from '../../ui/parcalar'
import { hesapla } from './teklif-hesap'

export default function TeklifYazdir({ id }) {
  const { firma } = useOturum()
  const { veri: t, hata, yukleniyor } = useKayit('teklifler', id, '*, personel:profiller!hazirlayan(id,ad)')
  useEffect(() => {
    if (t) document.title = `${t.kod} · Fiyat teklifi · ${firma.ad}`
  }, [t, firma.ad])

  if (yukleniyor) return <Yukleniyor />
  if (hata) return <div className="p-6"><HataKutusu metin={hata} /></div>
  const h = hesapla(t.kalemler, t.kdv_dahil)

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
            <p className="text-[11.5px] text-soluk">{firma.telefon} · {firma.eposta}</p>
          </div>
          <div className="text-right">
            <p className="font-display text-[16px] font-semibold">Fiyat teklifi</p>
            <p className="mt-1 tnum text-[12px]">{t.kod}</p>
            <p className="text-[11.5px] text-soluk">{tarih(t.olusturma)}</p>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-x-10 gap-y-1 border-b border-cizgi py-5">
          {[
            ['Sayın', t.ad],
            ['Telefon', t.telefon ? telefonGoster(t.telefon) : null],
            ['Plaka', t.plaka],
            ['Geçerlilik', t.gecerlilik ? tarih(t.gecerlilik) : null],
          ].map(([k, d]) => (
            <div key={k} className="flex gap-3 py-1">
              <span className="w-24 shrink-0 text-soluk">{k}</span>
              <span className={k === 'Plaka' ? 'tnum' : ''}>{d || '—'}</span>
            </div>
          ))}
        </section>

        <table className="mt-5 w-full text-[12.5px]">
          <thead>
            <tr className="border-b border-yazi text-left text-[11px] uppercase tracking-[0.08em] text-soluk">
              <th className="py-2 pr-3 font-semibold">Ürün / hizmet</th>
              <th className="px-3 py-2 text-right font-semibold">Adet</th>
              <th className="px-3 py-2 text-right font-semibold">Birim fiyat</th>
              <th className="px-3 py-2 text-right font-semibold">İskonto</th>
              <th className="py-2 pl-3 text-right font-semibold">Tutar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cizgi">
            {h.satirlar.map((k, i) => (
              <tr key={i}>
                <td className="py-2.5 pr-3">{k.ad}</td>
                <td className="tnum px-3 py-2.5 text-right tnum">{sayi(k.adet)} <span className="font-sans text-[11px] text-soluk">{k.birim}</span></td>
                <td className="tnum px-3 py-2.5 text-right tnum">{para(k.fiyat)}</td>
                <td className="tnum px-3 py-2.5 text-right tnum">{k.iskonto ? `%${sayi(k.iskonto)}` : '—'}</td>
                <td className="tnum py-2.5 pl-3 text-right tnum">{para(k.tutar)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex justify-end">
          <dl className="w-[78mm] text-[12.5px]">
            <div className="flex justify-between py-1"><dt className="text-soluk">Ara toplam (KDV hariç)</dt><dd className="tnum">{para(h.net)}</dd></div>
            {h.kdvler.map((k) => (
              <div key={k.oran} className="flex justify-between py-1"><dt className="text-soluk">KDV %{k.oran}</dt><dd className="tnum">{para(k.tutar)}</dd></div>
            ))}
            <div className="mt-1 flex justify-between border-t-2 border-yazi pt-2 text-[14px] font-semibold"><dt>Toplam</dt><dd className="tnum">{para(h.toplam)}</dd></div>
          </dl>
        </div>

        {t.notlar && <p className="mt-6 max-w-[80ch] rounded-md border border-cizgi px-4 py-3">{t.notlar}</p>}

        <footer className="mt-10 flex items-end justify-between gap-10 text-[11.5px]">
          <div>
            <p className="text-soluk">Hazırlayan</p>
            <p className="mt-1 font-medium">{t.personel?.ad ?? '—'}</p>
          </div>
          <p className="max-w-[60ch] text-right text-soluk">
            {t.gecerlilik ? `Bu teklif ${tarih(t.gecerlilik)} tarihine kadar geçerlidir. ` : ''}Toplam tutara KDV dahildir.
          </p>
        </footer>
        <p className="mt-8 text-[10px] text-silik">Teklif no {t.kod} · Managitor</p>
      </article>
    </div>
  )
}
