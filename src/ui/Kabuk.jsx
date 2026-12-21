/* Uygulama iskeleti: solda siyah menü (masaüstü), üstte çubuk + açılır menü (telefon). */

import { useEffect, useState } from 'react'
import { useOturum, ROLLER } from '../lib/oturum'
import { Bag } from '../lib/rota'
import { basHarf } from '../lib/bicim'
import { useSubeler } from '../lib/sube'
import { GRUPLAR } from '../moduller'
import Ikon from './Ikon'

export function Logo({ className = '' }) {
  return <span className={`font-display text-[13px] font-semibold tracking-[0.34em] ${className}`}>MANAGITOR</span>
}

function Menu({ moduller, aktif, rozetler, kapat }) {
  // Modüller gruplanır; başlık yalnız birden çok grup görünüyorsa yazılır
  const gruplar = []
  for (const m of moduller) {
    const g = m.grup ?? null
    const son = gruplar.at(-1)
    if (son && son.id === g) son.liste.push(m)
    else gruplar.push({ id: g, liste: [m] })
  }
  const basliklar = gruplar.filter((g) => g.id).length > 1
  return (
    <nav aria-label="Modüller" className="flex flex-col gap-2">
      {gruplar.map((g, i) => (
        <div key={g.id ?? i} className="flex flex-col gap-0.5">
          {basliklar && g.id && <p className="px-3 pb-0.5 pt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-kenar-soluk/70">{GRUPLAR[g.id]}</p>}
          {g.liste.map((m) => {
            const on = aktif === m.id
            return (
              <Bag
                key={m.id}
                to={m.yol}
                onClick={kapat}
                aria-current={on ? 'page' : undefined}
                className={`flex h-[34px] items-center gap-3 rounded-lg px-3 text-[14px] transition-colors ${on ? 'bg-kenar-2 text-kenar-yazi' : 'text-kenar-soluk hover:text-kenar-yazi'}`}
              >
                <Ikon ad={m.ikon} className="size-[18px]" />
                <span className="flex-1 truncate">{m.ad}</span>
                {rozetler[m.id] > 0 && <span className="tnum rounded-full bg-kenar-yazi px-1.5 text-[11.5px] font-semibold leading-5 text-kenar">{rozetler[m.id]}</span>}
              </Bag>
            )
          })}
        </div>
      ))}
    </nav>
  )
}

function Alt() {
  const { kullanici, cikis, demo } = useOturum()
  const { coklu, benim } = useSubeler()
  return (
    <div className="mt-auto space-y-3">
      {demo && (
        <p className="rounded-lg border border-kenar-cizgi px-3 py-2 text-[12px] leading-snug text-kenar-soluk">
          <span className="font-medium text-kenar-yazi">Demo</span> · bütün kayıtlar kurgusal, yalnız bu tarayıcıda tutulur.
        </p>
      )}
      <div className="flex items-center gap-3 border-t border-kenar-cizgi px-1 pt-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-kenar-2 text-[11.5px] font-semibold text-kenar-yazi" aria-hidden="true">
          {basHarf(kullanici?.ad)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] text-kenar-yazi">{kullanici?.ad}</p>
          <p className="text-[12px] text-kenar-soluk">{ROLLER[kullanici?.rol]}{coklu && benim && ` · ${benim.ad}`}</p>
        </div>
        <button type="button" onClick={cikis} className="grid size-8 place-items-center rounded-lg text-kenar-soluk hover:bg-kenar-2 hover:text-kenar-yazi" aria-label="Çıkış yap" title="Çıkış yap">
          <Ikon ad="cikis" />
        </button>
      </div>
    </div>
  )
}

export default function Kabuk({ moduller, aktif, rozetler = {}, children }) {
  const { firma } = useOturum()
  const [acik, setAcik] = useState(false)
  useEffect(() => {
    if (!acik) return
    const f = (e) => e.key === 'Escape' && setAcik(false)
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [acik])

  const ust = (
    <div className="px-1">
      <Logo className="text-kenar-yazi" />
      <p className="mt-1.5 text-[13px] text-kenar-soluk">{firma.ad}</p>
    </div>
  )

  return (
    <div className="min-h-dvh lg:pl-[240px]">
      <a href="#icerik" className="sr-only z-[90] rounded-lg bg-yuzey px-4 py-2 font-medium focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        İçeriğe geç
      </a>

      {/* Masaüstü menü */}
      <aside className="yazdirma fixed inset-y-0 left-0 z-30 hidden w-[240px] flex-col gap-5 bg-kenar px-3.5 py-5 lg:flex">
        {ust}
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 [scrollbar-width:thin]">
          <Menu moduller={moduller} aktif={aktif} rozetler={rozetler} />
        </div>
        <Alt />
      </aside>

      {/* Telefon üst çubuk */}
      <div className="yazdirma sticky top-0 z-30 flex h-14 items-center justify-between bg-kenar px-4 lg:hidden">
        <div className="flex items-baseline gap-3">
          <Logo className="text-kenar-yazi" />
          <span className="text-[12.5px] text-kenar-soluk">{firma.ad}</span>
        </div>
        <button type="button" onClick={() => setAcik(true)} aria-expanded={acik} className="flex h-9 items-center gap-2 rounded-lg border border-kenar-cizgi px-3 text-[13.5px] text-kenar-yazi">
          <Ikon ad="menu" /> Menü
          {Object.values(rozetler).some((n) => n > 0) && <span className="size-2 rounded-full bg-kenar-yazi" aria-hidden="true" />}
        </button>
      </div>
      {acik && (
        <div role="dialog" aria-modal="true" aria-label="Menü" className="fixed inset-0 z-50 flex flex-col gap-7 overflow-y-auto bg-kenar px-4 py-5 lg:hidden">
          <div className="flex items-start justify-between">
            {ust}
            <button type="button" onClick={() => setAcik(false)} className="grid size-9 place-items-center rounded-lg border border-kenar-cizgi text-kenar-yazi" aria-label="Menüyü kapat" autoFocus>
              <Ikon ad="kapat" />
            </button>
          </div>
          <Menu moduller={moduller} aktif={aktif} rozetler={rozetler} kapat={() => setAcik(false)} />
          <Alt />
        </div>
      )}

      <main id="icerik" className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  )
}
