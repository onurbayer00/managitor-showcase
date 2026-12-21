/* Oturum ve veri bağlamı: firma, demo/canlı, giriş yapan kullanıcı, veri katmanı. */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { degisinceHaberVer, demoVeri, supabaseVeri } from './veri'
import { hataMetni } from './bicim'

const Baglam = createContext(null)
export const useOturum = () => useContext(Baglam)

export const ROLLER = {
  yonetici: 'Yönetici',
  tezgah: 'Tezgâh',
  atolye: 'Atölye',
  muhasebe: 'Muhasebe',
}

/* Demo kullanıcısı kayıtlardan okunur: Ayarlar'da değişen rol ya da şube, kapatılan hesap girişte geçerli olur */
const demoKisi = async (veri, id) => (await veri.listele('profiller', { sirala: null })).find((k) => k.id === id && k.aktif) ?? null

/* "Bu bilgisayarda oturumu açık tut" seçilmezse oturum sekme kapanınca biter (sessionStorage) */
const hatirlaAnahtar = (kod) => `managitor-hatirla-${kod}`
function oturumDeposu(kod) {
  const kalici = () => localStorage.getItem(hatirlaAnahtar(kod)) !== '0'
  return {
    getItem: (k) => localStorage.getItem(k) ?? sessionStorage.getItem(k),
    setItem: (k, v) => {
      const [yaz, sil] = kalici() ? [localStorage, sessionStorage] : [sessionStorage, localStorage]
      yaz.setItem(k, v)
      sil.removeItem(k)
    },
    removeItem: (k) => {
      localStorage.removeItem(k)
      sessionStorage.removeItem(k)
    },
  }
}

export function OturumSaglayici({ firma, demo, children }) {
  const kullaniciRef = useRef(null)
  const sifirlamaRef = useRef(false) // şifre sıfırlanırken doğrulanan oturumla içeri girilmez
  const [kullanici, setKullanici] = useState(null)
  const [hazir, setHazir] = useState(false)
  const [mesaj, setMesaj] = useState(null)

  const sb = useMemo(
    () =>
      !demo && firma.supabase
        ? createClient(firma.supabase.url, firma.supabase.anahtar, { auth: { persistSession: true, storageKey: `managitor-${firma.kod}`, storage: oturumDeposu(firma.kod) } })
        : null,
    [firma, demo],
  )
  const veri = useMemo(() => (sb ? supabaseVeri(sb) : demoVeri(firma, () => kullaniciRef.current)), [sb, firma])

  // Firma bilgisi (ad, unvan, adres, telefon, e-posta) veritabanından gelir; boş alanlarda koddaki tanım kalır.
  // Yönetici Ayarlar'dan değiştirince her ekran (teklif, rapor, giriş sayfası) yenisini gösterir.
  const [firmaKayit, setFirmaKayit] = useState(null)
  useEffect(() => {
    let iptal = false
    const yukle = () =>
      veri
        .cagir('firma_kart')
        .then((k) => !iptal && setFirmaKayit(k))
        .catch(() => {}) // işlev henüz kurulmadıysa (0006) koddaki tanımla sürer
    yukle()
    const kapat = degisinceHaberVer((t) => (t === 'firma' || t === '*') && yukle())
    return () => {
      iptal = true
      kapat()
    }
  }, [veri])
  const firmaSon = useMemo(() => {
    const dolu = Object.fromEntries(Object.entries(firmaKayit ?? {}).filter(([, v]) => typeof v === 'string' && v.trim()))
    return { ...firma, ...dolu }
  }, [firma, firmaKayit])

  const ayarla = (k) => {
    kullaniciRef.current = k
    setKullanici(k)
  }

  // Canlı: Supabase oturumu → profil (pasif hesap içeri alınmaz)
  const profilYukle = useCallback(
    async (oturum) => {
      if (!oturum) {
        ayarla(null)
        setHazir(true)
        return
      }
      const { data, error } = await sb.from('profiller').select('*').eq('id', oturum.user.id).maybeSingle()
      if (error || !data || !data.aktif) {
        setMesaj(error ? hataMetni(error) : 'Hesabınız bu firmada tanımlı değil ya da kapatılmış. Yöneticinize başvurun.')
        await sb.auth.signOut()
        ayarla(null)
      } else ayarla({ ...data, eposta: oturum.user.email })
      setHazir(true)
    },
    [sb],
  )
  useEffect(() => {
    let iptal = false
    if (!sb) {
      let id = null
      try {
        id = JSON.parse(sessionStorage.getItem(`managitor-demo-oturum-${firma.kod}`))?.id
      } catch {
        /* yok say */
      }
      if (!id) setHazir(true)
      else
        demoKisi(veri, id).then((k) => {
          if (iptal) return
          ayarla(k)
          setHazir(true)
        })
      return () => {
        iptal = true
      }
    }
    sb.auth.getSession().then(({ data }) => !iptal && profilYukle(data.session))
    const { data: abone } = sb.auth.onAuthStateChange((olay, oturum) => {
      if (olay === 'SIGNED_OUT') ayarla(null)
      if (olay === 'SIGNED_IN' && !sifirlamaRef.current) setTimeout(() => !iptal && !sifirlamaRef.current && profilYukle(oturum), 0)
    })
    return () => {
      iptal = true
      abone.subscription.unsubscribe()
    }
  }, [sb, firma, veri, profilYukle])

  const giris = useCallback(
    async (eposta, sifre, hatirla = true) => {
      setMesaj(null)
      localStorage.setItem(hatirlaAnahtar(firma.kod), hatirla ? '1' : '0')
      const { error } = await sb.auth.signInWithPassword({ email: eposta.trim(), password: sifre })
      if (error) throw error
    },
    [sb, firma.kod],
  )

  // Şifre belirleme (ilk giriş ve unutulan şifre aynı yol): e-postaya kod gider (Supabase "Magic Link" ve
  // "Confirm signup" şablonlarında {{ .Token }}). Hesabı olmayan ama davet edilmiş e-postaya hesap burada açılır;
  // davetsiz e-posta veritabanında reddedilir (0006). Kod doğrulanınca yeni şifre kaydedilir, sonra içeri girilir.
  const sifre = useMemo(
    () => ({
      kodGonder: async (eposta) => {
        const { error } = await sb.auth.signInWithOtp({ email: eposta.trim(), options: { shouldCreateUser: true } })
        if (error) throw error
      },
      kodDogrula: async (eposta, kod) => {
        sifirlamaRef.current = true
        const email = eposta.trim(), token = kod.replace(/\s/g, '')
        let { error } = await sb.auth.verifyOtp({ email, token, type: 'email' })
        if (error) error = (await sb.auth.verifyOtp({ email, token, type: 'signup' })).error && error
        if (error) {
          sifirlamaRef.current = false
          throw error
        }
      },
      kaydet: async (yeni) => {
        const { error } = await sb.auth.updateUser({ password: yeni })
        if (error) throw error
        sifirlamaRef.current = false
        const { data } = await sb.auth.getSession()
        await profilYukle(data.session)
      },
      vazgec: async () => {
        if (!sifirlamaRef.current) return
        sifirlamaRef.current = false
        await sb.auth.signOut()
      },
    }),
    [sb, profilYukle],
  )
  const demoGiris = useCallback(
    async (id) => {
      const k = await demoKisi(veri, id)
      if (!k) return
      sessionStorage.setItem(`managitor-demo-oturum-${firma.kod}`, JSON.stringify({ id }))
      ayarla(k)
    },
    [firma, veri],
  )
  const cikis = useCallback(async () => {
    if (sb) await sb.auth.signOut()
    else sessionStorage.removeItem(`managitor-demo-oturum-${firma.kod}`)
    ayarla(null)
  }, [sb, firma.kod])

  const deger = useMemo(
    () => ({ firma: firmaSon, demo, veri, sb, kullanici, hazir, mesaj, giris, sifre, demoGiris, cikis }),
    [firmaSon, demo, veri, sb, kullanici, hazir, mesaj, giris, sifre, demoGiris, cikis],
  )
  return <Baglam.Provider value={deger}>{children}</Baglam.Provider>
}

/** Liste kancası: tablo değişince (bu sekmede kaydedilince) kendini yeniler. */
export function useListe(tablo, secenek = {}, bagimlilik = []) {
  const { veri } = useOturum()
  const [durum, setDurum] = useState({ veri: null, hata: null, yukleniyor: true })
  const anahtar = JSON.stringify(secenek)
  const yukle = useCallback(async () => {
    // Tablo verilmezse (firmada o paket yoksa) sorgu atılmaz
    if (!tablo) return setDurum({ veri: [], hata: null, yukleniyor: false })
    try {
      const v = await veri.listele(tablo, JSON.parse(anahtar))
      setDurum({ veri: v, hata: null, yukleniyor: false })
    } catch (e) {
      setDurum((d) => ({ ...d, hata: hataMetni(e), yukleniyor: false }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [veri, tablo, anahtar, ...bagimlilik])
  useEffect(() => {
    yukle()
    return degisinceHaberVer((t) => (t === tablo || t === '*') && yukle())
  }, [yukle, tablo])
  return { ...durum, yenile: yukle }
}

/** Tek kayıt kancası */
export function useKayit(tablo, id, sec) {
  const { veri } = useOturum()
  const [durum, setDurum] = useState({ veri: null, hata: null, yukleniyor: true })
  const yukle = useCallback(async () => {
    if (!id) return
    try {
      setDurum({ veri: await veri.getir(tablo, id, sec), hata: null, yukleniyor: false })
    } catch (e) {
      setDurum({ veri: null, hata: hataMetni(e), yukleniyor: false })
    }
  }, [veri, tablo, id, sec])
  useEffect(() => {
    yukle()
    return degisinceHaberVer((t) => (t === tablo || t === '*') && yukle())
  }, [yukle, tablo])
  return { ...durum, yenile: yukle }
}

/** Veritabanı işlevinin sonucunu listeler; verilen tablolardan biri değişince yenilenir */
export function useIslev(islev, argumanlar = {}, tablolar = []) {
  const { veri } = useOturum()
  const [durum, setDurum] = useState({ veri: null, hata: null, yukleniyor: true })
  const anahtar = JSON.stringify(argumanlar)
  const izle = tablolar.join(',')
  const yukle = useCallback(async () => {
    if (!islev) return setDurum({ veri: [], hata: null, yukleniyor: false })
    try {
      setDurum({ veri: await veri.cagir(islev, JSON.parse(anahtar)), hata: null, yukleniyor: false })
    } catch (e) {
      setDurum({ veri: null, hata: hataMetni(e), yukleniyor: false })
    }
  }, [veri, islev, anahtar])
  useEffect(() => {
    yukle()
    return degisinceHaberVer((t) => (t === '*' || izle.split(',').includes(t)) && yukle())
  }, [yukle, izle])
  return { ...durum, yenile: yukle }
}
