const fTam = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 })

/** ₺32.174.582 · −₺1.250 (kuruşsuz) */
export function tl(n) {
  if (n == null || !Number.isFinite(n)) return '—'
  return `${n < 0 ? '−' : ''}₺${fTam.format(Math.abs(n))}`
}
