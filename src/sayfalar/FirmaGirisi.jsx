/* Firma girişi (app.example.com): çalışan firmasını yazar, firmanın kendi giriş sayfasına gider.
   Kayıtlı firmalar burada listelenmez; kimin Managitor kullandığı dışarıya gösterilmez.
   Son girilen firma yalnız bu tarayıcıda hatırlanır.
   Tanıtım sayfasındaki form buraya ?ad=… ile gelir; firma bulunursa beklemeden girişine geçilir. */

import { useEffect, useState } from 'react'
import { firmaCoz, firmaGirisleri, tanitimAdresi } from '../firmalar'
import { Logo } from '../ui/Kabuk'
import { Alan, Dugme } from '../ui/parcalar'
import Ikon from '../ui/Ikon'

const ANAHTAR = 'managitor-son-firma'
// Tarayıcı depolamayı engelliyorsa hatırlama çalışmaz, giriş yine çalışır
const depo = {
  oku: () => { try { return localStorage.getItem(ANAHTAR) } catch { return null } },
  yaz: (kod) => { try { localStorage.setItem(ANAHTAR, kod) } catch { /* yok sayılır */ } },
  sil: () => { try { localStorage.removeItem(ANAHTAR) } catch { /* yok sayılır */ } },
}

const bulunamadi = (ad) => `“${ad}” adıyla bir firma bulunamadı. Yazımı kontrol edin ya da yöneticinizin gönderdiği adresi yapıştırın.`

function Secenek({ ad, alt, ...p }) {
  const E = p.href ? 'a' : 'button'
  return (
    <E {...p} className="group flex w-full items-center gap-3.5 rounded-xl border border-cizgi bg-yuzey px-4 py-3.5 text-left transition-colors hover:border-yazi">
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{ad}</span>
        <span className="block truncate text-[12.5px] text-soluk">{alt}</span>
      </span>
      <Ikon ad="sag" className="size-4 shrink-0 text-soluk transition-transform group-hover:translate-x-0.5 group-hover:text-yazi" />
    </E>
  )
}

export default function FirmaGirisi() {
  const [gelen] = useState(() => {
    const ad = (new URLSearchParams(window.location.search).get('ad') ?? '').trim().slice(0, 80)
    return { ad, firma: ad ? firmaCoz(ad) : null }
  })
  const [girdi, setGirdi] = useState(gelen.firma ? '' : gelen.ad)
  const [hata, setHata] = useState(gelen.ad && !gelen.firma ? bulunamadi(gelen.ad) : null)
  const [secim, setSecim] = useState(null) // birden çok giriş yeri olan firma
  const [son, setSon] = useState(() => firmaCoz(depo.oku() ?? ''))
  const tanitim = tanitimAdresi()
  const sonYerler = son ? firmaGirisleri(son) : []
  useEffect(() => { document.title = 'Firma girişi · Managitor' }, [])

  const gec = (firma, degistir = false) => {
    depo.yaz(firma.kod)
    const yerler = firmaGirisleri(firma)
    if (yerler.length > 1) {
      setSon(firma)
      setSecim(firma)
    }
    else window.location[degistir ? 'replace' : 'assign'](yerler[0].adres)
  }
  useEffect(() => {
    if (gelen.firma) gec(gelen.firma, true)
  }, [gelen])

  const gonder = (e) => {
    e.preventDefault()
    const firma = firmaCoz(girdi)
    if (!firma) {
      setHata(bulunamadi(girdi.trim()))
      return
    }
    gec(firma)
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="hidden flex-col justify-between bg-kenar p-10 text-kenar-yazi lg:flex xl:p-12">
        <Logo />
        <div className="max-w-[440px]">
          <p className="font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.03em]">Firma girişi</p>
          <p className="mt-4 text-[14px] leading-relaxed text-kenar-soluk">Her firma Managitor’a kendi adresinden girer. Giriş sayfası, açık bölümler ve çalışan hesapları firmaya aittir.</p>
        </div>
        <div className="space-y-4 text-[12.5px] leading-relaxed text-kenar-soluk">
          <p className="flex max-w-[440px] items-start gap-2 border-t border-kenar-cizgi pt-4">
            <Ikon ad="kilit" className="mt-0.5 size-3.5 shrink-0" />
            Her firmanın kayıtları kendi veritabanında tutulur; başka firmalarla paylaşılmaz.
          </p>
          <p>© {new Date().getFullYear()} Managitor</p>
        </div>
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="bg-kenar px-5 pb-6 pt-5 text-kenar-yazi lg:hidden">
          <Logo />
          <p className="mt-5 font-display text-[24px] font-semibold leading-tight tracking-[-0.02em]">Firma girişi</p>
        </div>

        <main className="flex flex-1 flex-col justify-center px-5 py-10 sm:px-10">
          {secim ? (
            <div className="mx-auto w-full max-w-[400px]">
              <h1 className="font-display text-[24px] font-semibold tracking-[-0.015em]">{secim.ad}</h1>
              <p className="mt-2 text-[13.5px] leading-relaxed text-soluk">Nereye gireceğinizi seçin; iki girişin hesapları ayrıdır.</p>
              <div className="mt-6 space-y-2">
                {firmaGirisleri(secim).map((y) => <Secenek key={y.ad} href={y.adres} ad={y.ad} alt={y.aciklama} />)}
              </div>
              <button type="button" onClick={() => setSecim(null)} className="mt-5 text-[13px] text-soluk underline underline-offset-4 hover:text-yazi">Başka firma yazın</button>
            </div>
          ) : (
          <div className="mx-auto w-full max-w-[400px]">
            <h1 className="font-display text-[24px] font-semibold tracking-[-0.015em]">Firmanızı yazın</h1>
            <p className="mt-2 text-[13.5px] leading-relaxed text-soluk">Sizi firmanızın giriş sayfasına yönlendirelim; oturumu orada açarsınız.</p>

            {son && (
              <div className="mt-6">
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <p className="text-[12.5px] text-soluk">Bu tarayıcıda son girilen</p>
                  <button type="button" onClick={() => { depo.sil(); setSon(null) }} className="text-[12.5px] text-soluk underline-offset-4 hover:text-yazi hover:underline">Unut</button>
                </div>
                {sonYerler.length > 1 ? <Secenek type="button" onClick={() => gec(son)} ad={son.ad} alt={sonYerler.map((y) => y.ad).join(' ya da ').toLocaleLowerCase('tr')} /> : <Secenek href={sonYerler[0].adres} ad={son.ad} alt={son.alanAdi} />}
              </div>
            )}

            <form onSubmit={gonder} noValidate className="mt-6 space-y-4">
              <Alan etiket={son ? 'Başka firma' : 'Firma adı ya da adresi'} hata={hata} ipucu="Örnek: firmaniz ya da firmaniz.example.com">
                <input type="text" autoComplete="organization" autoCapitalize="none" spellCheck={false} value={girdi} onChange={(e) => { setGirdi(e.target.value); setHata(null) }} className="girdi" autoFocus={!son} />
              </Alan>
              <Dugme tur="ana" type="submit" disabled={!girdi.trim()} className="w-full">Devam et</Dugme>
            </form>
            {tanitim && <p className="mt-6 text-[13px] text-soluk">Firmanız Managitor kullanmıyor mu? <a href={tanitim} className="text-yazi underline underline-offset-4">Tanıtım sayfasına bakın</a></p>}
          </div>
          )}
        </main>

        <p className="px-5 pb-6 text-center text-[12px] text-silik lg:hidden">© {new Date().getFullYear()} Managitor</p>
      </div>
    </div>
  )
}
