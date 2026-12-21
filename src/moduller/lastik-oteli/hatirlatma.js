/* Lastik oteli: müşteriyi aramak için önerilen tarih. Kış lastiği 1 Kasım'da, yaz lastiği 1 Nisan'da
   takılır; dört mevsimde hatırlatma önerilmez. Yeni kayıt ve Excel'den aktarım ortak kullanır. */

import { gunISO } from '../../lib/bicim'

export function hatirlatmaOner(mevsim, giris = gunISO()) {
  if (mevsim === 'dort_mevsim') return ''
  const ay = mevsim === 'kis' ? '11' : '04'
  const y = +giris.slice(0, 4)
  return giris < `${y}-${ay}-01` ? `${y}-${ay}-01` : `${y + 1}-${ay}-01`
}
