/* Yüklenen görseli tarayıcıda küçültür: en fazla `enGenis` piksel, WebP (Safari'de JPEG), en fazla `enFazla` bayt. */

export async function gorselHazirla(dosya, { enGenis = 1600, kalite = 0.82, enFazla = 900 * 1024 } = {}) {
  if (!/^image\/(jpeg|png|webp)$/.test(dosya?.type ?? '')) throw new Error('Yalnız JPG, PNG ya da WebP görsel yüklenebilir.')
  const bmp = await createImageBitmap(dosya)
  const oran = Math.min(1, enGenis / bmp.width)
  const w = Math.round(bmp.width * oran)
  const h = Math.round(bmp.height * oran)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close?.()
  const al = (tur, q) => new Promise((tamam) => c.toBlob(tamam, tur, q))
  let b = await al('image/webp', kalite)
  if (!b || b.type !== 'image/webp') b = await al('image/jpeg', kalite)
  for (let q = kalite - 0.12; b.size > enFazla && q > 0.4; q -= 0.12) b = await al(b.type, q)
  if (b.size > enFazla) throw new Error('Görsel çok büyük. Daha küçük bir dosya seçin.')
  return { blob: b, uzanti: b.type === 'image/webp' ? 'webp' : 'jpg', genislik: w, yukseklik: h }
}
