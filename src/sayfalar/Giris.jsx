/* Giriş: solda firma bilgisi, sağda oturum açma (canlı) ya da demo kullanıcı seçimi.
   Yöneticinin Ayarlar'dan eklediği çalışan ilk girişte, şifresini unutan da sonradan
   e-postaya gelen kodla şifresini belirler. */

import { useId, useState } from 'react'
import { useOturum, useListe, ROLLER } from '../lib/oturum'
import { useSubeler } from '../lib/sube'
import { basHarf, hataMetni } from '../lib/bicim'
import { TEK_FIRMA, girisAdresi } from '../firmalar'
import { gorunenModuller } from '../moduller'
import { Logo } from '../ui/Kabuk'
import { Alan, Dugme, HataKutusu, bildir } from '../ui/parcalar'
import Ikon from '../ui/Ikon'

const PAKETLER = {
  cekirdek: 'Talep, randevu, teklif, sipariş ve müşteri takibi',
  stok: 'Stok ve günlük satış',
  crm: 'CRM ve müşteri sadakati',
  servis: 'Servis iş emirleri',
  aku: 'Akü testleri',
  otel: 'Lastik oteli',
  web: 'Web sitesi: duyuru, kampanya, fiyat, internetten randevu',
}
const EN_AZ = 8

function FirmaPaneli({ firma }) {
  const cokSube = (firma.demo?.subeler?.length ?? 0) > 1
  return (
    <div className="hidden flex-col justify-between bg-kenar p-10 text-kenar-yazi lg:flex xl:p-12">
      <Logo />
      <div className="max-w-[440px]">
        <p className="font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.03em]">{firma.ad}</p>
        <p className="mt-3 text-[12.5px] uppercase leading-relaxed tracking-[0.06em] text-kenar-soluk">{firma.unvan}</p>
        <div className="mt-10 border-t border-kenar-cizgi pt-6">
          <p className="mb-3 text-[12px] font-medium text-kenar-soluk">Bu adreste açık bölümler</p>
          <ul className="space-y-2.5 text-[14px]">
            {firma.paketler.map((p) => (
              <li key={p} className="flex items-start gap-3">
                <span className="mt-[9px] h-px w-3 shrink-0 bg-kenar-soluk" aria-hidden="true" />
                {p === 'stok' && cokSube ? 'Şubelerin stoğu, şubeler arası ürün isteme ve günlük satış' : p === 'servis' && firma.servis?.ad ? `${firma.servis.ad}: iş emirleri` : (PAKETLER[p] ?? p)}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="space-y-4 text-[12.5px] leading-relaxed text-kenar-soluk">
        <p className="max-w-[440px]">
          {firma.adres}
          <br />
          <span className="tnum">{firma.telefon}</span> · {firma.alanAdi}
        </p>
        <p className="flex max-w-[440px] items-start gap-2 border-t border-kenar-cizgi pt-4">
          <Ikon ad="kilit" className="mt-0.5 size-3.5 shrink-0" />
          {firma.ad} kayıtları yalnız bu firmanın veritabanında tutulur; başka firmalarla paylaşılmaz.
        </p>
        <p>© {new Date().getFullYear()} Managitor</p>
      </div>
    </div>
  )
}

function SifreAlani({ deger, onDegis, etiket = 'Şifre', otomatik = 'current-password', ipucu, hata }) {
  const [goster, setGoster] = useState(false)
  const [caps, setCaps] = useState(false)
  const capsBak = (e) => setCaps(!!e.getModifierState?.('CapsLock'))
  const id = useId()
  return (
    <Alan etiket={etiket} hata={hata} ipucu={caps ? null : ipucu} girdiId={id}>
      <div className="relative">
        <input
          id={id}
          aria-invalid={hata ? true : undefined}
          type={goster ? 'text' : 'password'}
          autoComplete={otomatik}
          required
          value={deger}
          onChange={(e) => onDegis(e.target.value)}
          onKeyDown={capsBak}
          onKeyUp={capsBak}
          onBlur={() => setCaps(false)}
          className="girdi pr-11"
        />
        <button
          type="button"
          onClick={() => setGoster((x) => !x)}
          className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-soluk hover:bg-yuzey-2 hover:text-yazi"
          aria-label={goster ? 'Şifreyi gizle' : 'Şifreyi göster'}
          aria-pressed={goster}
        >
          <Ikon ad={goster ? 'goz-kapali' : 'goz'} />
        </button>
      </div>
      {caps && (
        <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-uyari" role="status">
          <Ikon ad="uyari" className="size-3.5" /> Caps Lock açık
        </p>
      )}
    </Alan>
  )
}

function GirisFormu({ unuttum }) {
  const { giris, mesaj } = useOturum()
  const [eposta, setEposta] = useState('')
  const [sifre, setSifre] = useState('')
  const [hatirla, setHatirla] = useState(true)
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const gonder = async (e) => {
    e.preventDefault()
    setHata(null)
    setBekle(true)
    try {
      await giris(eposta, sifre, hatirla)
    } catch (err) {
      setHata(hataMetni(err))
    } finally {
      setBekle(false)
    }
  }
  return (
    <form onSubmit={gonder} className="mt-7 space-y-4">
      {(hata || mesaj) && <HataKutusu metin={hata || mesaj} />}
      <Alan etiket="E-posta">
        <input type="email" autoComplete="username" required value={eposta} onChange={(e) => setEposta(e.target.value)} className="girdi" autoFocus />
      </Alan>
      <SifreAlani deger={sifre} onDegis={setSifre} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2.5 text-[13.5px]">
          <input type="checkbox" checked={hatirla} onChange={(e) => setHatirla(e.target.checked)} className="size-4 accent-yazi" />
          Bu bilgisayarda oturumu açık tut
        </label>
        <button type="button" onClick={() => unuttum(eposta)} className="text-[13.5px] font-medium underline-offset-4 hover:underline">
          Şifremi unuttum
        </button>
      </div>
      <Dugme tur="ana" type="submit" disabled={bekle} className="w-full">
        {bekle ? 'Oturum açılıyor…' : 'Oturum aç'}
      </Dugme>
      <p className="text-[13.5px] text-soluk">
        İlk kez mi giriyorsunuz?{' '}
        <button type="button" onClick={() => unuttum(eposta)} className="font-medium text-yazi underline underline-offset-4">
          Şifrenizi belirleyin
        </button>
      </p>
      <p className="text-[12.5px] leading-relaxed text-soluk">Ortak kullanılan bilgisayarlarda “açık tut” seçeneğini kaldırın; oturum tarayıcı kapanınca biter.</p>
    </form>
  )
}

function SifreSifirla({ ilkEposta, geri }) {
  const { sifre: s } = useOturum()
  const [adim, setAdim] = useState('eposta') // eposta → kod
  const [eposta, setEposta] = useState(ilkEposta ?? '')
  const [kod, setKod] = useState('')
  const [yeni, setYeni] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [dogrulandi, setDogrulandi] = useState(false)
  const [hata, setHata] = useState(null)
  const [bilgi, setBilgi] = useState(null)
  const [bekle, setBekle] = useState(false)

  const kodGonder = async (e) => {
    e?.preventDefault()
    setHata(null)
    setBekle(true)
    try {
      await s.kodGonder(eposta)
      setAdim('kod')
      setBilgi(`${eposta.trim()} adresine bir kod gönderildi. E-posta birkaç dakikada gelmezse gereksiz klasörüne bakın.`)
    } catch (err) {
      setHata(hataMetni(err))
    } finally {
      setBekle(false)
    }
  }
  const kisa = yeni && yeni.length < EN_AZ
  const uyusmuyor = tekrar && yeni !== tekrar
  const kaydet = async (e) => {
    e.preventDefault()
    if (kisa || uyusmuyor || !yeni) return
    setHata(null)
    setBekle(true)
    try {
      if (!dogrulandi) {
        await s.kodDogrula(eposta, kod)
        setDogrulandi(true)
      }
      await s.kaydet(yeni)
    } catch (err) {
      setHata(hataMetni(err))
    } finally {
      setBekle(false)
    }
  }
  const vazgec = async () => {
    await s.vazgec()
    geri(eposta)
  }

  return (
    <div className="mt-7">
      {adim === 'eposta' ? (
        <form onSubmit={kodGonder} className="space-y-4">
          <p className="text-[13.5px] leading-relaxed text-soluk">Yöneticinizin sizi eklediği e-posta adresini yazın. Bu adrese gelen kodla şifrenizi belirlersiniz; ilk girişte de şifre unutulduğunda da yol aynıdır.</p>
          {hata && <HataKutusu metin={hata} />}
          <Alan etiket="E-posta">
            <input type="email" autoComplete="username" required value={eposta} onChange={(e) => setEposta(e.target.value)} className="girdi" autoFocus />
          </Alan>
          <Dugme tur="ana" type="submit" disabled={bekle || !eposta.includes('@')} className="w-full">
            {bekle ? 'Gönderiliyor…' : 'Kod gönder'}
          </Dugme>
        </form>
      ) : (
        <form onSubmit={kaydet} className="space-y-4">
          {bilgi && <p className="rounded-lg bg-yuzey-2 px-3.5 py-3 text-[13px] leading-relaxed">{bilgi}</p>}
          {hata && <HataKutusu metin={hata} />}
          {!dogrulandi && (
            <Alan etiket="E-postadaki kod">
              <input inputMode="numeric" autoComplete="one-time-code" required value={kod} onChange={(e) => setKod(e.target.value.replace(/[^\d]/g, '').slice(0, 10))} className="girdi tnum tracking-[0.3em]" autoFocus placeholder="••••••" />
            </Alan>
          )}
          <SifreAlani etiket="Yeni şifre" otomatik="new-password" deger={yeni} onDegis={setYeni} ipucu={`En az ${EN_AZ} karakter.`} hata={kisa ? `En az ${EN_AZ} karakter olmalı.` : null} />
          <SifreAlani etiket="Yeni şifre (tekrar)" otomatik="new-password" deger={tekrar} onDegis={setTekrar} hata={uyusmuyor ? 'Şifreler aynı değil.' : null} />
          <Dugme tur="ana" type="submit" disabled={bekle || (!dogrulandi && kod.length < 6) || !yeni || kisa || yeni !== tekrar} className="w-full">
            {bekle ? 'Kaydediliyor…' : 'Şifreyi kaydet ve gir'}
          </Dugme>
          {!dogrulandi && (
            <button type="button" onClick={kodGonder} disabled={bekle} className="text-[13px] text-soluk underline-offset-4 hover:text-yazi hover:underline">
              Kodu yeniden gönder
            </button>
          )}
        </form>
      )}
      <button type="button" onClick={vazgec} className="mt-6 inline-flex items-center gap-1 text-[13.5px] font-medium underline-offset-4 hover:underline">
        <Ikon ad="sol" className="size-3.5" /> Oturum açmaya dön
      </button>
    </div>
  )
}

const kapsam = (firma, rol) => {
  const m = gorunenModuller(firma, rol).filter((x) => x.id !== 'panel')
  if (!m.length) return 'Bu firmada açık bölüm yok'
  const adlar = m.map((x) => x.ad)
  return adlar.length > 4 ? `${adlar.slice(0, 4).join(', ')} ve ${adlar.length - 4} bölüm daha` : adlar.join(', ')
}

function DemoSecim({ firma }) {
  const { demoGiris, veri } = useOturum()
  const { coklu, ad: subeAdi } = useSubeler()
  const kisiler = useListe('profiller', { esit: { aktif: true }, sirala: null })
  return (
    <>
      <p className="mt-2 text-[13.5px] leading-relaxed text-soluk">Demo sürüm. Bütün kayıtlar kurgusal ve yalnız bu tarayıcıda tutulur. Rolüne göre ekranları görmek için bir kullanıcı seçin.</p>
      <ul className="mt-6 space-y-2">
        {(kisiler.veri ?? []).map((k) => (
          <li key={k.id}>
            <button type="button" onClick={() => demoGiris(k.id)} className="group flex w-full items-center gap-3.5 rounded-xl border border-cizgi bg-yuzey px-4 py-3.5 text-left transition-colors hover:border-yazi">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-yazi text-[13px] font-semibold text-white" aria-hidden="true">{basHarf(k.ad)}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{k.ad}</span>
                  <span className="text-[12.5px] text-soluk">{ROLLER[k.rol]}{coklu && ` · ${k.sube_id ? `${subeAdi(k.sube_id)} şubesi` : 'bütün şubeler'}`}</span>
                </span>
                <span className="block truncate text-[12.5px] text-soluk">{kapsam(firma, k.rol)}</span>
              </span>
              <Ikon ad="sag" className="size-4 shrink-0 text-soluk transition-transform group-hover:translate-x-0.5 group-hover:text-yazi" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => (veri.sifirla(), bildir('Demo kayıtları baştan oluşturuldu'))} className="mt-5 text-[13px] text-soluk underline underline-offset-4 hover:text-yazi">
        Demo kayıtlarını baştan oluştur
      </button>
    </>
  )
}

export default function Giris() {
  const { firma, demo } = useOturum()
  const [ekran, setEkran] = useState({ ad: 'giris' })
  const sifirla = ekran.ad === 'sifirla'

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <FirmaPaneli firma={firma} />

      <div className="flex min-w-0 flex-col">
        {/* Telefon başlığı */}
        <div className="bg-kenar px-5 pb-6 pt-5 text-kenar-yazi lg:hidden">
          <Logo />
          <p className="mt-5 font-display text-[24px] font-semibold leading-tight tracking-[-0.02em]">{firma.ad}</p>
          <p className="mt-1 text-[12.5px] text-kenar-soluk">{firma.alanAdi}</p>
        </div>

        <main className="flex flex-1 flex-col justify-center px-5 py-10 sm:px-10">
          <div className="mx-auto w-full max-w-[400px]">
            <h1 className="font-display text-[24px] font-semibold tracking-[-0.015em]">{demo ? 'Demo hesabı seçin' : sifirla ? 'Şifre belirle' : 'Oturum aç'}</h1>
            {!demo && !sifirla && <p className="mt-2 text-[13.5px] text-soluk">{firma.ad} çalışanları içindir. Hesabınızı yöneticiniz açar.</p>}
            {demo ? <DemoSecim firma={firma} /> : sifirla ? <SifreSifirla ilkEposta={ekran.eposta} geri={() => setEkran({ ad: 'giris' })} /> : <GirisFormu unuttum={(eposta) => setEkran({ ad: 'sifirla', eposta })} />}
            {!sifirla && !TEK_FIRMA && (
              <p className="mt-6 border-t border-cizgi pt-5 text-[13px] text-soluk">
                {firma.ad} çalışanı değil misiniz?{' '}
                <a href={girisAdresi()} className="font-medium text-yazi underline underline-offset-4">Başka firma seçin</a>
              </p>
            )}
          </div>
        </main>

        <p className="px-5 pb-6 text-center text-[12px] text-silik lg:hidden">© {new Date().getFullYear()} Managitor</p>
      </div>
    </div>
  )
}
