/* Küçük yönlendirici: adres çubuğu ile ekran eşleşir, geri tuşu çalışır. */

import { useEffect, useState } from 'react'

const OLAY = 'managitor:rota'
// Uygulama bir alt klasörde yayınlanabilir (GitHub Pages): rota içerde hep "/" ile başlar, adres çubuğunda klasör adı da bulunur
const KOK = import.meta.env.BASE_URL.replace(/\/$/, '')
const icYol = () => (KOK && location.pathname.startsWith(KOK) ? location.pathname.slice(KOK.length) : location.pathname) || '/'

export function git(yol, { degistir = false } = {}) {
  const hedef = yerelli(yol)
  if (degistir) history.replaceState(null, '', hedef)
  else history.pushState(null, '', hedef)
  window.dispatchEvent(new Event(OLAY))
  window.scrollTo(0, 0)
}

/** Yerelde ?firma= / ?canli= parametreleri sayfa değişince kaybolmasın; yeni sekmede açılan bağlantılar da bunu kullanır */
export function yerelli(yol) {
  const p = new URLSearchParams(location.search)
  const [yolKismi, sorgu = ''] = yol.split('?')
  const k = new URLSearchParams(sorgu)
  for (const a of ['firma', 'canli']) if (p.get(a) && !k.has(a)) k.set(a, p.get(a))
  const s = k.toString()
  return `${KOK}${yolKismi}${s ? `?${s}` : ''}`
}

export function useRota() {
  const oku = () => ({ yol: icYol(), sorgu: new URLSearchParams(location.search) })
  const [r, setR] = useState(oku)
  useEffect(() => {
    const f = () => setR(oku())
    window.addEventListener('popstate', f)
    window.addEventListener(OLAY, f)
    return () => {
      window.removeEventListener('popstate', f)
      window.removeEventListener(OLAY, f)
    }
  }, [])
  return r
}

/** "/musteriler/:id" kalıbını yolla eşleştirir → { id } ya da null */
export function eslestir(kalip, yol) {
  const k = kalip.split('/').filter(Boolean)
  const y = yol.split('/').filter(Boolean)
  if (k.length !== y.length) return null
  const p = {}
  for (let i = 0; i < k.length; i++) {
    if (k[i].startsWith(':')) p[k[i].slice(1)] = decodeURIComponent(y[i])
    else if (k[i] !== y[i]) return null
  }
  return p
}

/** <a> gibi davranır ama sayfayı yeniden yüklemez */
export function Bag({ to, onClick, ...p }) {
  return (
    <a
      href={yerelli(to)}
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || p.target) return
        e.preventDefault()
        git(to)
      }}
      {...p}
    />
  )
}
