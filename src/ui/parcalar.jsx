/* Ortak ekran parçaları. Siyah–beyaz; renk yalnız durum rozetlerinde. */

import { cloneElement, isValidElement, useEffect, useId, useRef, useSyncExternalStore } from 'react'
import Ikon from './Ikon'

export function SayfaBaslik({ baslik, alt, sag, geri }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {geri}
        <h1 className="font-display text-[26px] font-semibold leading-tight tracking-[-0.02em]">{baslik}</h1>
        {alt && <p className="mt-1 text-[13.5px] text-soluk">{alt}</p>}
      </div>
      {sag && <div className="flex flex-wrap items-center gap-2">{sag}</div>}
    </header>
  )
}

export function Kart({ baslik, sag, children, className = '', govde = 'p-5' }) {
  return (
    <section className={`min-w-0 rounded-xl border border-cizgi bg-yuzey ${className}`}>
      {(baslik || sag) && (
        <div className="flex items-center justify-between gap-3 border-b border-cizgi px-5 py-3.5">
          {baslik && <h2 className="text-[13.5px] font-semibold">{baslik}</h2>}
          {sag}
        </div>
      )}
      <div className={govde}>{children}</div>
    </section>
  )
}

const DUGME = {
  ana: 'bg-yazi text-white hover:bg-yazi-2 border border-yazi',
  cizgi: 'border border-cizgi-2 bg-yuzey text-yazi hover:border-yazi',
  sade: 'text-yazi-2 hover:bg-yuzey-2',
  tehlike: 'border border-kotu/30 bg-yuzey text-kotu hover:bg-kotu-zemin',
}
export function Dugme({ tur = 'cizgi', boyut = 'orta', ikon, children, className = '', as: Bilesen = 'button', ...p }) {
  const b = boyut === 'kucuk' ? 'h-8 px-3 text-[13px] gap-1.5' : 'h-10 px-4 text-[14px] gap-2'
  return (
    <Bilesen
      {...(Bilesen === 'button' ? { type: 'button' } : {})}
      className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg font-medium transition-colors disabled:pointer-events-none disabled:opacity-45 ${b} ${DUGME[tur]} ${className}`}
      {...p}
    >
      {ikon && <Ikon ad={ikon} className={boyut === 'kucuk' ? 'size-3.5' : 'size-4'} />}
      {children}
    </Bilesen>
  )
}

const TON = {
  iyi: 'bg-iyi-zemin text-iyi',
  kotu: 'bg-kotu-zemin text-kotu',
  uyari: 'bg-uyari-zemin text-uyari',
  notr: 'bg-yuzey-2 text-yazi-2',
  koyu: 'bg-yazi text-white',
  cizgi: 'border border-cizgi-2 text-yazi-2',
}
export function Rozet({ ton = 'notr', children, nokta = true }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-medium ${TON[ton]}`}>
      {nokta && ton !== 'notr' && ton !== 'cizgi' && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  )
}

/** Süzgeç çipleri: [{ id, ad, sayi }] */
export function Cipler({ secenekler, deger, onSec, etiket = 'Süzgeç' }) {
  return (
    <div role="group" aria-label={etiket} className="flex flex-wrap gap-1.5">
      {secenekler.map((s) => {
        const on = s.id === deger
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={on}
            onClick={() => onSec(s.id)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] transition-colors ${on ? 'border-yazi bg-yazi font-medium text-white' : 'border-cizgi-2 bg-yuzey text-yazi-2 hover:border-yazi'}`}
          >
            {s.ad}
            {s.sayi != null && <span className={`tnum ${on ? 'text-white/70' : 'text-soluk'}`}>{s.sayi}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function Arama({ deger, onDegis, yer = 'Ara' }) {
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{yer}</span>
      <Ikon ad="ara" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-soluk" />
      <input type="search" value={deger} onChange={(e) => onDegis(e.target.value)} placeholder={yer} className="girdi pl-9" />
    </label>
  )
}

/** Etiketli alan. Çocuk tek bir girdi; etiket ona otomatik bağlanır.
    Girdi bir kapsayıcının içindeyse (şifre ve göster düğmesi gibi) girdiId verilir; etiket o kimliğe bağlanır. */
export function Alan({ etiket, ipucu, hata, children, className = '', zorunlu, girdiId }) {
  const id = useId()
  const tek = !girdiId && isValidElement(children)
  const girdi = tek ? cloneElement(children, { id: children.props.id ?? id, 'aria-invalid': hata ? true : undefined }) : children
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={girdiId ?? (tek ? (children.props.id ?? id) : undefined)} className="mb-1.5 block text-[12.5px] font-medium text-yazi-2">
        {etiket}
        {zorunlu && <span className="text-soluk"> *</span>}
      </label>
      {girdi}
      {hata ? <p className="mt-1 text-[12.5px] text-kotu">{hata}</p> : ipucu ? <p className="mt-1 text-[12.5px] text-soluk">{ipucu}</p> : null}
    </div>
  )
}

/** Seçenek düğmeleri (radyo yerine) */
export function Secenek({ etiket, secenekler, deger, onSec, zorunlu }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 block text-[12.5px] font-medium text-yazi-2">
        {etiket}
        {zorunlu && <span className="text-soluk"> *</span>}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {secenekler.map(([v, ad]) => (
          <button key={v} type="button" aria-pressed={deger === v} onClick={() => onSec(v)} className={`h-9 rounded-lg border px-3 text-[13.5px] transition-colors ${deger === v ? 'border-yazi bg-yazi font-medium text-white' : 'border-cizgi-2 bg-yuzey text-yazi-2 hover:border-yazi'}`}>
            {ad}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Yan pencere (masaüstünde sağdan, telefonda tam ekran). Esc ve arka plan tıklaması kapatır. */
export function Pencere({ acik, kapat, baslik, ust, children, alt, genis = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (acik && !d.open) {
      d.showModal()
      // Tarayıcı odağı ilk düğmeye (Kapat) verir; fareyle açılan pencerede halka görünmesin diye odak pencerenin kendisinde başlar
      if (document.activeElement?.hasAttribute('data-kapat')) d.focus()
    }
    if (!acik && d.open) d.close()
  }, [acik])
  return (
    <dialog
      ref={ref}
      onClose={kapat}
      onCancel={(e) => {
        e.preventDefault()
        kapat()
      }}
      onClick={(e) => e.target === ref.current && kapat()}
      aria-label={typeof baslik === 'string' ? baslik : undefined}
      tabIndex={-1}
      className={`m-0 ml-auto h-dvh outline-none max-h-dvh w-full max-w-full bg-transparent p-0 text-yazi sm:p-3 ${genis ? 'sm:max-w-[760px]' : 'sm:max-w-[540px]'}`}
    >
      {acik && (
        <div className="flex h-full flex-col overflow-hidden bg-yuzey sm:rounded-2xl sm:border sm:border-cizgi">
          <div className="flex items-start justify-between gap-4 border-b border-cizgi px-5 py-4">
            <div className="min-w-0">
              {ust && <p className="mb-1 text-[12.5px] text-soluk">{ust}</p>}
              <h2 className="font-display text-[19px] font-semibold leading-snug tracking-[-0.01em]">{baslik}</h2>
            </div>
            <button type="button" data-kapat onClick={kapat} className="grid size-9 shrink-0 place-items-center rounded-full border border-cizgi-2 text-soluk hover:border-yazi hover:text-yazi" aria-label="Kapat">
              <Ikon ad="kapat" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
          {alt && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-cizgi bg-zemin px-5 py-3.5">{alt}</div>}
        </div>
      )}
    </dialog>
  )
}

export function Bos({ baslik, metin, eylem }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-medium">{baslik}</p>
      {metin && <p className="mx-auto mt-1 max-w-[44ch] text-[13.5px] text-soluk">{metin}</p>}
      {eylem && <div className="mt-5">{eylem}</div>}
    </div>
  )
}

export function Yukleniyor() {
  return (
    <div className="space-y-2 p-5" aria-label="Yükleniyor" role="status">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-9 animate-pulse rounded-md bg-yuzey-2" />
      ))}
    </div>
  )
}

export function HataKutusu({ metin }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-kotu/25 bg-kotu-zemin px-3.5 py-3 text-[13.5px] text-kotu">
      <Ikon ad="uyari" className="mt-0.5 size-4 shrink-0" />
      <span>{metin}</span>
    </div>
  )
}

/** Tanım listesi: [[etiket, değer], …] */
export function Bilgiler({ satirlar, className = '' }) {
  return (
    <dl className={`divide-y divide-cizgi ${className}`}>
      {satirlar
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => (
          <div key={k} className="grid grid-cols-[minmax(0,10rem)_1fr] gap-3 py-2.5 text-[13.5px]">
            <dt className="text-soluk">{k}</dt>
            <dd className="min-w-0 break-words text-yazi">{v === null || v === '' ? <span className="text-silik">—</span> : v}</dd>
          </div>
        ))}
    </dl>
  )
}

/* ------------------------------------------------------------ Bildirimler */
let bildirimler = []
const abone = new Set()
export function bildir(metin, { ton = 'koyu', eylem } = {}) {
  const id = Math.random().toString(36).slice(2)
  bildirimler = [...bildirimler, { id, metin, ton, eylem }]
  abone.forEach((f) => f())
  setTimeout(() => {
    bildirimler = bildirimler.filter((b) => b.id !== id)
    abone.forEach((f) => f())
  }, 5000)
}
export function Bildirimler() {
  const liste = useSyncExternalStore(
    (f) => (abone.add(f), () => abone.delete(f)),
    () => bildirimler,
  )
  // Açık pencereler (dialog) tarayıcının üst katmanında durur; bildirim de oraya
  // (popover) çıkar ve her yeni bildirimde en üste alınır, pencerenin arkasında kalmaz.
  const kutu = useRef(null)
  useEffect(() => {
    const k = kutu.current
    if (!k?.showPopover) return
    const t = setTimeout(() => {
      if (k.matches(':popover-open')) k.hidePopover()
      if (liste.length) k.showPopover()
    }, 30)
    return () => clearTimeout(t)
  }, [liste])
  return (
    <div
      ref={kutu}
      popover="manual"
      className="pointer-events-none fixed inset-x-0 top-auto bottom-4 z-[100] m-0 flex h-auto w-auto max-w-none flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 px-4 [&:not(:popover-open)]:hidden"
      aria-live="polite"
    >
      {liste.map((b) => (
        <div key={b.id} className={`pointer-events-auto flex items-center gap-4 rounded-xl px-4 py-3 text-[13.5px] shadow-[0_12px_32px_-12px_rgb(0_0_0/0.45)] ${b.ton === 'kotu' ? 'bg-kotu text-white' : 'bg-yazi text-white'}`}>
          <span>{b.metin}</span>
          {b.eylem}
        </div>
      ))}
    </div>
  )
}
