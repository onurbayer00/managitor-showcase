/* Modül listesi. Paket: firmada açık olmalı ("temel" her firmada); roller: kimler görür; grup: menüdeki başlık. */

import { lazy } from 'react'
import Panel from './panel/Panel'
import Talepler from './talepler/Talepler'
import Randevular from './randevular/Randevular'
import Teklifler from './teklifler/Teklifler'
import Siparisler from './siparisler/Siparisler'
import Aranacaklar from './aranacaklar/Aranacaklar'
import AkuTestleri from './aku/AkuTestleri'
import LastikOteli from './lastik-oteli/LastikOteli'
import Musteriler from './musteriler/Musteriler'
import Stok from './stok/Stok'
import Satislar from './satis/Satislar'
import Crm from './crm/Crm'
import Servis from './servis/Servis'
import WebSitesi from './web-sitesi/WebSitesi'

// Ayarlar yalnız yöneticiye açılır; ilk girişte ayrıca yüklenir
const Ayarlar = lazy(() => import('./ayarlar/Ayarlar'))

const HERKES = ['yonetici', 'tezgah', 'atolye', 'muhasebe']

export const GRUPLAR = { gunluk: 'Günlük iş', musteri: 'Müşteri', stok: 'Stok ve satış', atolye: 'Atölye', yonetim: 'Yönetim' }

export const MODULLER = [
  { id: 'panel', ad: 'Panel', yol: '/', ikon: 'panel', paket: 'cekirdek', roller: HERKES, bilesen: Panel },
  { id: 'talepler', ad: 'Talepler', yol: '/talepler', ikon: 'gelen', paket: 'cekirdek', grup: 'gunluk', roller: ['yonetici', 'tezgah'], bilesen: Talepler },
  { id: 'randevular', ad: 'Randevular', yol: '/randevular', ikon: 'takvim', paket: 'cekirdek', grup: 'gunluk', roller: ['yonetici', 'tezgah', 'atolye'], bilesen: Randevular },
  { id: 'teklifler', ad: 'Teklifler', yol: '/teklifler', ikon: 'belge', paket: 'cekirdek', grup: 'gunluk', roller: ['yonetici', 'tezgah', 'muhasebe'], bilesen: Teklifler },
  { id: 'siparisler', ad: 'Siparişler', yol: '/siparisler', ikon: 'kutu', paket: 'cekirdek', grup: 'gunluk', roller: ['yonetici', 'tezgah', 'atolye'], bilesen: Siparisler },
  { id: 'stok', ad: 'Stok', yol: '/stok', ikon: 'raf', paket: 'stok', grup: 'stok', roller: HERKES, bilesen: Stok },
  { id: 'satislar', ad: 'Günlük satış', yol: '/satislar', ikon: 'kasa', paket: 'stok', grup: 'stok', roller: ['yonetici', 'tezgah', 'muhasebe'], bilesen: Satislar },
  { id: 'musteriler', ad: 'Müşteriler', yol: '/musteriler', ikon: 'kisiler', paket: 'cekirdek', grup: 'musteri', roller: HERKES, bilesen: Musteriler },
  { id: 'crm', ad: 'CRM ve sadakat', yol: '/crm', ikon: 'kalp', paket: 'crm', grup: 'musteri', roller: ['yonetici', 'tezgah', 'muhasebe'], bilesen: Crm },
  { id: 'aranacaklar', ad: 'Aranacaklar', yol: '/aranacaklar', ikon: 'cagri', paket: 'cekirdek', grup: 'musteri', roller: ['yonetici', 'tezgah'], bilesen: Aranacaklar },
  { id: 'servis', ad: 'Servis', yol: '/servis', ikon: 'anahtar', paket: 'servis', grup: 'atolye', roller: ['yonetici', 'tezgah', 'atolye'], bilesen: Servis },
  { id: 'aku', ad: 'Akü testleri', yol: '/aku', ikon: 'aku', paket: 'aku', grup: 'atolye', roller: ['yonetici', 'tezgah', 'atolye'], bilesen: AkuTestleri },
  { id: 'lastik-oteli', ad: 'Lastik oteli', yol: '/lastik-oteli', ikon: 'lastik', paket: 'otel', grup: 'atolye', roller: ['yonetici', 'tezgah', 'atolye'], bilesen: LastikOteli },
  { id: 'web-sitesi', ad: 'Web sitesi', yol: '/web-sitesi', ikon: 'kure', paket: 'web', grup: 'yonetim', roller: ['yonetici'], bilesen: WebSitesi },
  { id: 'ayarlar', ad: 'Ayarlar', yol: '/ayarlar', ikon: 'ayar', paket: 'temel', grup: 'yonetim', roller: ['yonetici'], bilesen: Ayarlar },
]

const paketVar = (firma, paket) => paket === 'temel' || firma.paketler.includes(paket)
export const erisir = (id, rol) => !!MODULLER.find((m) => m.id === id)?.roller.includes(rol)
/** Rol izin verse de paketi kapalı bölüm açılmaz */
export const acikMi = (firma, id, rol) => erisir(id, rol) && paketVar(firma, MODULLER.find((m) => m.id === id).paket)
// Servis bölümü firmanın servis markasıyla anılır
const adli = (firma, m) => (m.id === 'servis' && firma.servis?.ad ? { ...m, ad: firma.servis.ad } : m)
export const gorunenModuller = (firma, rol) => MODULLER.filter((m) => paketVar(firma, m.paket) && m.roller.includes(rol)).map((m) => adli(firma, m))
