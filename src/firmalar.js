/* ==========================================================================
   Firmalar. Her firma: kendi alt alan adı, kendi Supabase projesi (ayrı veritabanı),
   kendi modül paketleri. Kod tek, veri ayrı. Firma tanımları src/firmalar/ içinde,
   her firma ayrı dosyada; derlemeye hangilerinin gireceğini FIRMALAR ortam değişkeni
   belirler (vite.config.js).

   Paketler: cekirdek (panel, talepler, randevular, teklifler, siparişler, aranacaklar, müşteriler)
             stok (stok, şubeler arası transfer, günlük satış) · crm (CRM ve sadakat)
             servis (servis iş emirleri; adı firma.servis içinde)
             aku (akü testleri) · otel (lastik oteli) · web (web sitesi yönetimi, siteden randevu)
   Ayarlar her firmada vardır.
   urunTurleri: stokta ve teklifte açık ürün türleri (lastik, aku, jant)
   demo: kurgusal tanıtım verisinin ayarları (src/lib/demo-veri.js)
   ========================================================================== */

import FIRMA_LISTESI from 'virtual:firmalar'

export const FIRMALAR = FIRMA_LISTESI

const KOK_ALAN = '.example.com'

/** Firma girişi: çalışan firmasını yazar, firmanın kendi adresine gider */
export const GIRIS_ADI = 'app.example.com'

/** Derlemede tek firma varsa yerelde doğrudan o açılır (tanıtım kurulumu) */
export const TEK_FIRMA = Object.keys(FIRMALAR).length === 1 ? Object.values(FIRMALAR)[0] : null

const yerelMi = (konum) => konum.hostname === 'localhost' || konum.hostname === '127.0.0.1'

/**
 * Adrese göre firmayı bulur.
 * ornek.example.com → o firma (Supabase tanımlıysa canlı, değilse demo)
 * app.example.com → firma girişi (secim)
 * Diğer adresler (localhost, GitHub Pages) → derlemedeki tek firma ya da ?firma=…; her zaman demo.
 *   Yerelde ?canli=1 ile tanımlı Supabase'e bağlanır.
 */
export function firmayiBul(konum = window.location) {
  const host = konum.hostname
  if (host === GIRIS_ADI) return { firma: null, demo: false, secim: true }
  if (host.endsWith(KOK_ALAN)) {
    const firma = kodlaBul(host.slice(0, -KOK_ALAN.length))
    return { firma, demo: !!firma && !firma.supabase, secim: false }
  }
  const p = new URLSearchParams(konum.search)
  if (!p.get('firma') && !TEK_FIRMA) return { firma: null, demo: false, secim: true }
  const firma = TEK_FIRMA ?? kodlaBul(p.get('firma'))
  return { firma, demo: !(yerelMi(konum) && firma?.supabase && p.get('canli') === '1'), secim: false }
}

const kodlaBul = (kod) => (Object.hasOwn(FIRMALAR, kod) ? FIRMALAR[kod] : null)

const HARF = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }
const sade = (s) => s.toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (h) => HARF[h]).replace(/[^a-z0-9]/g, '')

/** Yazılanı firmaya çevirir: "ornek", "Örnek Lastik", "ornek.example.com", "https://ornek.example.com/teklifler" */
export function firmaCoz(girdi) {
  const adres = girdi.trim().toLowerCase().replace(/^https?:\/\//, '').split(/[/?#]/)[0]
  const aranan = sade(adres.endsWith(KOK_ALAN) ? adres.slice(0, -KOK_ALAN.length) : girdi)
  if (!aranan) return null
  return Object.values(FIRMALAR).find((f) => f.kod === aranan || sade(f.ad) === aranan) ?? null
}

/** Firmanın giriş sayfası; yerelde aynı sunucuda ?firma= ile açılır */
export const firmaAdresi = (firma, konum = window.location) => (yerelMi(konum) ? `${konum.origin}/?firma=${firma.kod}` : `https://${firma.alanAdi}/`)

/** Firmanın birden çok giriş yeri varsa (firma.girisler) seçenekler; yoksa tek seçenek, kendi adresi */
export const firmaGirisleri = (firma, konum = window.location) =>
  (firma.girisler ?? [{ ad: firma.ad, aciklama: firma.alanAdi }]).map((g) => ({ ...g, adres: g.adres ?? firmaAdresi(firma, konum) }))

/** Tanıtım sayfasının adresi; yerelde bağlantı gösterilmez */
export const tanitimAdresi = (konum = window.location) => (yerelMi(konum) ? null : 'https://www.example.com/')

/** Firma girişi sayfasının adresi */
export const girisAdresi = (konum = window.location) => (yerelMi(konum) ? `${konum.origin}/` : `https://${GIRIS_ADI}/`)
