/* Müşteriye verilen akü test raporu: A4, yazdırılır ya da PDF olarak kaydedilir. */

import { useEffect } from 'react'
import { useOturum, useKayit } from '../../lib/oturum'
import { tarih, tarihSaat, telefonGoster, volt as v } from '../../lib/bicim'
import { Dugme, HataKutusu, Yukleniyor } from '../../ui/parcalar'
import { GARANTI_KARARLARI, SARJ_SISTEMI, SONUCLAR } from './aku-kurallar'


function Cubuk({ oran }) {
  return (
    <span className="mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-[#e6e6e1]" aria-hidden="true">
      <span className="block h-full rounded-full bg-yazi" style={{ width: `${Math.max(2, Math.min(100, oran))}%` }} />
    </span>
  )
}

export default function AkuRapor({ id }) {
  const { firma } = useOturum()
  const { veri: t, hata, yukleniyor } = useKayit('aku_testleri', id, '*, musteri:musteriler(id,ad,telefon), arac:araclar(id,marka,model,yil), personel:profiller!test_eden(id,ad)')
  useEffect(() => {
    if (t) document.title = `${t.kod} · Akü test raporu · ${firma.ad}`
  }, [t, firma.ad])

  if (yukleniyor) return <Yukleniyor />
  if (hata) return <div className="p-6"><HataKutusu metin={hata} /></div>
  const s = SONUCLAR[t.sonuc]
  const ccaOran = t.olculen_cca && t.nominal_cca ? Math.round((t.olculen_cca / t.nominal_cca) * 100) : null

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
            <p className="mt-1 max-w-[60ch] text-[11.5px] text-soluk">{firma.adres}</p>
            <p className="text-[11.5px] text-soluk">{firma.telefon} · {firma.eposta}</p>
          </div>
          <div className="text-right">
            <p className="font-display text-[16px] font-semibold">Akü test raporu</p>
            <p className="mt-1 tnum text-[12px]">{t.kod}</p>
            <p className="text-[11.5px] text-soluk">{tarihSaat(t.test_tarihi)}</p>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-x-10 gap-y-1 border-b border-cizgi py-5">
          {[
            ['Müşteri', t.musteri?.ad],
            ['Telefon', t.musteri?.telefon ? telefonGoster(t.musteri.telefon) : null],
            ['Plaka', t.plaka],
            ['Araç', t.arac ? [t.arac.marka, t.arac.model, t.arac.yil].filter(Boolean).join(' ') : null],
            ['Akü', `${t.aku_marka}${t.aku_model ? ` · ${t.aku_model}` : ''}`],
            ['Etiket değerleri', [t.kapasite_ah && `${t.kapasite_ah} Ah`, t.nominal_cca && `${t.nominal_cca} A (CCA)`].filter(Boolean).join(' · ') || null],
          ].map(([k, d]) => (
            <div key={k} className="flex gap-3 py-1">
              <span className="w-28 shrink-0 text-soluk">{k}</span>
              <span className={k === 'Plaka' ? 'tnum font-medium' : ''}>{d || '—'}</span>
            </div>
          ))}
        </section>

        <section className="py-5">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-soluk">Ölçüm sonuçları</h2>
          <div className="grid grid-cols-4 gap-3">
            <div className="rounded-md border border-cizgi p-3">
              <p className="text-[11px] text-soluk">Voltaj</p>
              <p className="tnum mt-1 font-display text-[20px] font-medium">{t.voltaj != null ? `${v(t.voltaj)} V` : '—'}</p>
              <p className="text-[10.5px] text-soluk">Dolu akü ≈ 12,6 V</p>
            </div>
            <div className="rounded-md border border-cizgi p-3">
              <p className="text-[11px] text-soluk">Marş akımı (CCA)</p>
              <p className="tnum mt-1 font-display text-[20px] font-medium">{t.olculen_cca != null ? `${t.olculen_cca} A` : '—'}</p>
              {ccaOran != null && (
                <>
                  <p className="text-[10.5px] text-soluk">Etiketin %{ccaOran}’i</p>
                  <Cubuk oran={ccaOran} />
                </>
              )}
            </div>
            <div className="rounded-md border border-cizgi p-3">
              <p className="text-[11px] text-soluk">Sağlık (SOH)</p>
              <p className="tnum mt-1 font-display text-[20px] font-medium">{t.saglik != null ? `%${t.saglik}` : '—'}</p>
              {t.saglik != null && <Cubuk oran={t.saglik} />}
            </div>
            <div className="rounded-md border border-cizgi p-3">
              <p className="text-[11px] text-soluk">Şarj (SOC)</p>
              <p className="tnum mt-1 font-display text-[20px] font-medium">{t.sarj != null ? `%${t.sarj}` : '—'}</p>
              {t.sarj != null && <Cubuk oran={t.sarj} />}
            </div>
          </div>
          {t.sarj_sistemi && <p className="mt-3 text-[11.5px] text-soluk">Aracın şarj sistemi (dinamo): {SARJ_SISTEMI[t.sarj_sistemi].toLocaleLowerCase('tr')}.</p>}
        </section>

        <section className="rounded-md border-2 border-yazi p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-soluk">Sonuç</p>
          <p className="mt-1 font-display text-[20px] font-semibold">{s.uzun}</p>
          {t.aciklama && <p className="mt-2 max-w-[80ch] text-[12.5px]">{t.aciklama}</p>}
        </section>

        {t.garanti && (
          <section className="mt-5 border-t border-cizgi pt-5">
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-soluk">Garanti başvurusu</h2>
            <div className="grid grid-cols-3 gap-x-8">
              {[
                ['Fatura no', t.fatura_no],
                ['Satış tarihi', t.satis_tarihi ? tarih(t.satis_tarihi) : null],
                ['Karar', t.garanti_karari ? GARANTI_KARARLARI[t.garanti_karari].ad : null],
              ].map(([k, d]) => (
                <div key={k}>
                  <p className="text-[11px] text-soluk">{k}</p>
                  <p className={k === 'Fatura no' ? 'tnum' : 'font-medium'}>{d || '—'}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <footer className="mt-10 grid grid-cols-2 gap-10 text-[11.5px]">
          <div>
            <p className="text-soluk">Testi yapan</p>
            <p className="mt-1 font-medium">{t.personel?.ad ?? '—'}</p>
            <div className="mt-8 border-t border-cizgi pt-1 text-soluk">İmza</div>
          </div>
          <div>
            <p className="text-soluk">Müşteri</p>
            <p className="mt-1 font-medium">{t.musteri?.ad ?? '—'}</p>
            <div className="mt-8 border-t border-cizgi pt-1 text-soluk">İmza</div>
          </div>
        </footer>
        <p className="mt-8 text-[10px] text-silik">Ölçümler test cihazından alınmıştır. Rapor no {t.kod} · Managitor</p>
      </article>
    </div>
  )
}
