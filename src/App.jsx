import { Suspense, useEffect, useState } from 'react'
import { useOturum } from './lib/oturum'
import { eslestir, git, useRota } from './lib/rota'
import { degisinceHaberVer } from './lib/veri'
import Kabuk from './ui/Kabuk'
import { Bildirimler, Bos, Dugme, Yukleniyor } from './ui/parcalar'
import Giris from './sayfalar/Giris'
import RandevuAl from './sayfalar/RandevuAl'
import { gorunenModuller } from './moduller'
import { MusteriDetay } from './moduller/musteriler/Musteriler'
import AkuRapor from './moduller/aku/AkuRapor'
import LastikEtiket from './moduller/lastik-oteli/LastikEtiket'
import TeklifYazdir from './moduller/teklifler/TeklifYazdir'
import ServisFormu from './moduller/servis/ServisFormu'
import { Bag } from './lib/rota'

/** Menüdeki sayılar: yanıt bekleyen yeni talepler, onay bekleyen web randevuları */
const ROZETLER = { talepler: 'talepler', randevular: 'randevular' }
function useRozetler(moduller) {
  const { veri } = useOturum()
  const [r, setR] = useState({})
  const izlenen = moduller.filter((m) => ROZETLER[m.id]).map((m) => m.id).join(',')
  useEffect(() => {
    if (!izlenen) return
    const ids = izlenen.split(',')
    const yukle = (tablo) =>
      ids
        .filter((id) => !tablo || tablo === '*' || ROZETLER[id] === tablo)
        .forEach((id) => veri.say(ROZETLER[id], { esit: { durum: 'yeni' } }).then((n) => setR((x) => ({ ...x, [id]: n }))).catch(() => {}))
    yukle()
    const t = setInterval(() => !document.hidden && yukle(), 60000)
    const kapat = degisinceHaberVer((tablo) => yukle(tablo))
    return () => {
      clearInterval(t)
      kapat()
    }
  }, [veri, izlenen])
  return r
}

export default function App() {
  const { firma, kullanici, hazir } = useOturum()
  const { yol } = useRota()
  const moduller = kullanici ? gorunenModuller(firma, kullanici.rol) : []
  const rozetler = useRozetler(moduller)

  // Sekme başlığı sayfayı söyler: "Siparişler · Örnek Lastik"
  // Müşteriye açık randevu sayfası: oturum gerekmez
  const randevuSayfasi = yol === '/randevu-al' && firma.paketler.includes('web') && firma.paketler.includes('cekirdek')
  const sayfaAdi = randevuSayfasi ? 'Randevu al' : !kullanici ? 'Oturum aç' : yol.startsWith('/musteriler/') ? 'Müşteri' : moduller.find((m) => m.yol === yol)?.ad
  useEffect(() => {
    document.title = sayfaAdi ? `${sayfaAdi} · ${firma.ad}` : `${firma.ad} · Managitor`
  }, [sayfaAdi, firma.ad])

  // Panel paketi olmayan firmada (ör. yalnız web sitesi) açılış ilk modüle gider
  const panelYok = kullanici && yol === '/' && !moduller.some((m) => m.yol === '/') && moduller.length > 0
  useEffect(() => {
    if (panelYok) git(moduller[0].yol, { degistir: true })
  }, [panelYok, moduller])

  if (randevuSayfasi) return <RandevuAl />
  if (!hazir) return null
  if (!kullanici) return <><Giris /><Bildirimler /></>

  // Kabuksuz sayfalar (yazdırma)
  const rapor = eslestir('/aku/:id/rapor', yol)
  if (rapor && moduller.some((m) => m.id === 'aku')) return <AkuRapor id={rapor.id} />
  const etiket = eslestir('/lastik-oteli/:id/etiket', yol)
  if (etiket && moduller.some((m) => m.id === 'lastik-oteli')) return <LastikEtiket id={etiket.id} />
  const teklif = eslestir('/teklifler/:id/yazdir', yol)
  if (teklif && moduller.some((m) => m.id === 'teklifler')) return <TeklifYazdir id={teklif.id} />
  const servis = eslestir('/servis/:id/yazdir', yol)
  if (servis && moduller.some((m) => m.id === 'servis')) return <ServisFormu id={servis.id} />
  if (panelYok) return null

  const musteri = eslestir('/musteriler/:id', yol)
  const modul = musteri ? moduller.find((m) => m.id === 'musteriler') : moduller.find((m) => m.yol === yol)
  const Bilesen = musteri ? () => <MusteriDetay id={musteri.id} /> : modul?.bilesen
  const panelVar = moduller.some((m) => m.yol === '/')

  return (
    <Kabuk moduller={moduller} aktif={modul?.id} rozetler={rozetler}>
      {Bilesen ? (
        <Suspense fallback={<Yukleniyor />}>
          <Bilesen key={yol} />
        </Suspense>
      ) : !moduller.length ? (
        <div className="grid min-h-[70vh] place-items-center">
          <Bos baslik="Bu hesaba açık bölüm yok" metin="Hesabınızın rolüyle açılan bir bölüm bulunmuyor. Erişim için firmanızın yöneticisiyle konuşun." />
        </div>
      ) : (
        <div className="grid min-h-[70vh] place-items-center">
          <Bos baslik="Sayfa bulunamadı" metin="Bu sayfa yok ya da görme yetkiniz yok." eylem={<Dugme as={Bag} to="/">{panelVar ? 'Panele dön' : 'Ana sayfaya dön'}</Dugme>} />
        </div>
      )}
      <Bildirimler />
    </Kabuk>
  )
}
