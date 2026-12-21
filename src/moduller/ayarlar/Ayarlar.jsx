/* Ayarlar (yalnız yönetici): firma bilgisi, çalışanlar, veri yedeği. */

import { useState } from 'react'
import { useOturum, useListe, ROLLER } from '../../lib/oturum'
import { useSubeler } from '../../lib/sube'
import { goreli, gunISO, hataMetni, telefonGoster, telefonTemizle } from '../../lib/bicim'
import { excelYaz, indir } from '../../lib/excel'
import { Alan, Bilgiler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { gorunenModuller } from '../index'

/* Yedeğe giren tablolar, paketlerine göre: [tablo, sayfa adı] */
const YEDEK = {
  temel: [['firma', 'Firma'], ['profiller', 'Kullanıcılar']],
  cekirdek: [['musteriler', 'Müşteriler'], ['araclar', 'Araçlar'], ['talepler', 'Talepler'], ['randevular', 'Randevular'], ['teklifler', 'Teklifler'], ['siparisler', 'Siparişler'], ['aramalar', 'Aramalar']],
  stok: [['subeler', 'Şubeler'], ['urunler', 'Ürünler'], ['urun_maliyetleri', 'Alış fiyatları'], ['stok', 'Stok'], ['stok_hareketleri', 'Stok hareketleri'], ['transferler', 'Transferler'], ['satislar', 'Satışlar'], ['satis_maliyetleri', 'Satış maliyetleri']],
  crm: [['gorusmeler', 'Görüşmeler']],
  servis: [['is_emirleri', 'İş emirleri']],
  aku: [['aku_testleri', 'Akü testleri']],
  otel: [['lastik_oteli', 'Lastik oteli']],
  web: [['fiyat_listesi', 'Fiyat listesi'], ['kampanyalar', 'Kampanyalar']],
}
const SINIR = 32000 // Excel hücresine sığan metin
const hucre = (v) => {
  if (v == null) return null
  if (typeof v === 'number' || typeof v === 'boolean') return v
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return { tarih: v }
    return v.length > SINIR ? v.slice(0, SINIR) + '…' : v
  }
  const j = JSON.stringify(v)
  return j.length > SINIR ? j.slice(0, SINIR) + '…' : j
}
function sayfa(ad, kayitlar, atla = []) {
  const alanlar = []
  for (const k of kayitlar) for (const a of Object.keys(k)) if (!alanlar.includes(a) && !atla.includes(a)) alanlar.push(a)
  return { ad, satirlar: [alanlar.length ? alanlar : ['(boş)'], ...kayitlar.map((k) => alanlar.map((a) => (typeof k[a] === 'string' && k[a].startsWith('data:') ? '(görsel)' : hucre(k[a]))))] }
}

function VeriYedegi() {
  const { firma, veri } = useOturum()
  const [bekle, setBekle] = useState(false)
  const tablolar = ['temel', ...firma.paketler].flatMap((p) => YEDEK[p] ?? [])
  const al = async () => {
    setBekle(true)
    try {
      const sayfalar = []
      for (const [t, ad] of tablolar) {
        const kayitlar = await veri.listele(t, { sirala: null, limit: 200000 })
        sayfalar.push(sayfa(ad, kayitlar))
      }
      indir(excelYaz(sayfalar), `managitor-yedek-${firma.kod}-${gunISO()}.xlsx`)
      bildir('Yedek indirildi')
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    } finally {
      setBekle(false)
    }
  }
  return (
    <Kart baslik="Veri yedeği">
      <p className="text-[13.5px] text-yazi-2">Bütün kayıtlar tek bir Excel dosyası olarak bu bilgisayara iner; her bölüm ayrı sayfadadır.</p>
      <p className="mt-2 text-[12.5px] text-soluk">Dosyada müşteri adı ve telefonu gibi kişisel veriler vardır; şifreli bir klasörde saklayın, e-postayla göndermeyin.</p>
      <Dugme className="mt-4" ikon="indir" disabled={bekle} onClick={al}>{bekle ? 'Hazırlanıyor…' : 'Yedeği indir'}</Dugme>
    </Kart>
  )
}

/* ------------------------------------------------------------ Firma */
function FirmaPenceresi({ kapat }) {
  const { firma, veri } = useOturum()
  const [d, setD] = useState({ ad: firma.ad ?? '', unvan: firma.unvan ?? '', adres: firma.adres ?? '', telefon: firma.telefon ?? '', eposta: firma.eposta ?? '' })
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const deg = (a) => (e) => setD((x) => ({ ...x, [a]: e.target.value }))
  const ad = d.ad.trim()
  const telefonHam = d.telefon.trim()
  const telefon = telefonTemizle(telefonHam) ? telefonGoster(telefonTemizle(telefonHam)) : telefonHam
  const hatalar = {
    ad: d.ad && (ad.length < 2 || ad.length > 80) ? '2–80 karakter olmalı.' : null,
    telefon: telefonHam && !/^[0-9 +()-]{7,20}$/.test(telefonHam) ? 'Yalnız rakam, boşluk ve + ( ) - kullanın.' : null,
    eposta: d.eposta.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.eposta.trim()) ? 'E-posta adresi geçerli değil.' : null,
  }
  const gecerli = ad.length >= 2 && !Object.values(hatalar).some(Boolean)

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      await veri.guncelle('firma', 1, { ad, unvan: d.unvan.trim() || null, adres: d.adres.trim() || null, telefon: telefon || null, eposta: d.eposta.trim().toLowerCase() || null })
      bildir('Firma bilgileri kaydedildi')
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
    } finally {
      setBekle(false)
    }
  }

  return (
    <Pencere
      acik
      kapat={kapat}
      baslik="Firma bilgileri"
      alt={
        <>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>{bekle ? 'Kaydediliyor…' : 'Kaydet'}</Dugme>
        </>
      }
    >
      <div className="space-y-4">
        {hata && <HataKutusu metin={hata} />}
        <Alan etiket="Firma adı" zorunlu hata={hatalar.ad} ipucu="Kenar çubuğunda, giriş sayfasında ve mesajlarda görünen kısa ad.">
          <input className="girdi" value={d.ad} onChange={deg('ad')} maxLength={80} autoComplete="organization" />
        </Alan>
        <Alan etiket="Ticari unvan" ipucu="Teklif ve raporların altında yazar.">
          <input className="girdi" value={d.unvan} onChange={deg('unvan')} maxLength={160} />
        </Alan>
        <Alan etiket="Adres">
          <textarea className="girdi min-h-[76px] py-2" value={d.adres} onChange={deg('adres')} maxLength={250} autoComplete="street-address" />
        </Alan>
        <div className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Telefon" hata={hatalar.telefon}>
            <input className="girdi tnum" value={d.telefon} onChange={deg('telefon')} onBlur={() => setD((x) => ({ ...x, telefon }))} inputMode="tel" autoComplete="tel" placeholder="0232 000 00 00" />
          </Alan>
          <Alan etiket="E-posta" hata={hatalar.eposta}>
            <input className="girdi" type="email" value={d.eposta} onChange={deg('eposta')} autoComplete="email" />
          </Alan>
        </div>
        <p className="text-[12.5px] text-soluk">Web sitesi ve uygulama adresi değişikliği için Managitor ile görüşün.</p>
      </div>
    </Pencere>
  )
}

/* ------------------------------------------------------------ Çalışanlar */
const ROL_ACIKLAMA = {
  yonetici: 'Her bölümü görür; ayarları, çalışanları ve fiyatları yönetir.',
  tezgah: 'Müşteri karşılar; talep, randevu, teklif ve siparişleri yürütür.',
  atolye: 'Atölyedeki işleri, akü testlerini ve lastik otelini görür.',
  muhasebe: 'Teklifleri, satışları ve kârı görür.',
}

function girisMetni(firma, ad, eposta) {
  return `Merhaba ${ad.split(' ')[0]}, ${firma.ad} için Managitor hesabınız açıldı. https://${firma.alanAdi} adresine girin, “İlk kez mi giriyorsunuz? Şifrenizi belirleyin” bağlantısına tıklayın ve ${eposta} adresinize gelen kodla şifrenizi belirleyin.`
}

async function kopyala(metin) {
  try {
    await navigator.clipboard.writeText(metin)
    bildir('Giriş bilgisi kopyalandı')
  } catch {
    bildir('Kopyalanamadı; metni elle seçip kopyalayın.', { ton: 'kotu' })
  }
}

function CalisanPenceresi({ kapat }) {
  const { firma, veri, demo } = useOturum()
  const [d, setD] = useState({ ad: '', eposta: '', rol: 'tezgah' })
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const [sonuc, setSonuc] = useState(null)
  const ad = d.ad.trim().replace(/\s+/g, ' ')
  const eposta = d.eposta.trim().toLowerCase()
  const epostaGecerli = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(eposta)
  const gecerli = ad.length >= 2 && ad.length <= 80 && epostaGecerli
  const bolumler = gorunenModuller(firma, d.rol)

  const ekle = async () => {
    setBekle(true)
    setHata(null)
    try {
      const r = await veri.cagir('calisan_ekle', { p_eposta: eposta, p_ad: ad, p_rol: d.rol })
      setSonuc({ durum: r, ad, eposta, rol: d.rol })
      bildir(r === 'eklendi' ? `${ad} etkinleştirildi` : `${ad} eklendi`)
    } catch (e) {
      setHata(hataMetni(e))
    } finally {
      setBekle(false)
    }
  }

  if (sonuc) {
    const metin = girisMetni(firma, sonuc.ad, sonuc.eposta)
    return (
      <Pencere acik kapat={kapat} baslik={`${sonuc.ad} eklendi`} alt={<Dugme tur="ana" onClick={kapat}>Tamam</Dugme>}>
        <div className="space-y-5 text-[13.5px] leading-relaxed">
          {sonuc.durum === 'eklendi' ? (
            <p>Bu e-postayla açılmış bir hesap zaten vardı; {ROLLER[sonuc.rol].toLocaleLowerCase('tr')} rolüyle etkinleştirildi. Mevcut şifresiyle girebilir.</p>
          ) : (
            <>
              <p>
                {ROLLER[sonuc.rol]} rolüyle eklendi. Hesap, çalışan ilk girişte şifresini belirleyince açılır; o zamana kadar aşağıda “Davet bekleyenler” arasında görünür.
              </p>
              <div>
                <p className="mb-1.5 text-[12.5px] font-medium text-yazi-2">Çalışana gönderin</p>
                <p className="rounded-lg bg-yuzey-2 px-3.5 py-3 text-[13px]">{metin}</p>
                <Dugme className="mt-3" boyut="kucuk" onClick={() => kopyala(metin)}>Metni kopyala</Dugme>
              </div>
              {demo && <p className="text-[12.5px] text-soluk">Demoda bu kişiyle giriş yapılamaz; canlı sistemde çalışan kendi şifresini belirler.</p>}
            </>
          )}
        </div>
      </Pencere>
    )
  }

  return (
    <Pencere
      acik
      kapat={kapat}
      baslik="Çalışan ekle"
      alt={
        <>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={ekle}>{bekle ? 'Ekleniyor…' : 'Ekle'}</Dugme>
        </>
      }
    >
      <div className="space-y-5">
        {hata && <HataKutusu metin={hata} />}
        <Alan etiket="Ad soyad" zorunlu>
          <input className="girdi" value={d.ad} onChange={(e) => setD((x) => ({ ...x, ad: e.target.value }))} maxLength={80} autoComplete="off" autoFocus />
        </Alan>
        <Alan etiket="E-posta" zorunlu hata={d.eposta && !epostaGecerli ? 'E-posta adresi geçerli değil.' : null} ipucu="Çalışan bu adresle girer; şifre belirleme kodu bu adrese gider.">
          <input className="girdi" type="email" value={d.eposta} onChange={(e) => setD((x) => ({ ...x, eposta: e.target.value }))} autoComplete="off" />
        </Alan>
        <div>
          <Secenek etiket="Rol" zorunlu secenekler={Object.entries(ROLLER)} deger={d.rol} onSec={(rol) => setD((x) => ({ ...x, rol }))} />
          <div className="mt-3 rounded-lg bg-yuzey-2 px-3.5 py-3 text-[13px] leading-relaxed">
            {bolumler.length ? (
              <>
                <p>{ROL_ACIKLAMA[d.rol]}</p>
                <p className="mt-1 text-[12.5px] text-soluk">Göreceği bölümler: {bolumler.map((m) => m.ad).join(', ')}</p>
              </>
            ) : (
              <p>Bu firmada {ROLLER[d.rol].toLocaleLowerCase('tr')} rolünün göreceği bölüm yok; giriş yapınca boş bir ekran görür.</p>
            )}
          </div>
        </div>
      </div>
    </Pencere>
  )
}

function Davetler() {
  const { firma, veri } = useOturum()
  const l = useListe('davetler', { sirala: ['olusturma', false] })
  if (l.hata || !l.veri?.length) return null
  const geriAl = async (x) => {
    if (!confirm(`${x.ad} için davet geri alınsın mı? Bu e-postayla hesap açılamaz.`)) return
    try {
      await veri.sil('davetler', x.id)
      bildir('Davet geri alındı')
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    }
  }
  return (
    <div className="border-t border-cizgi">
      <h3 className="px-5 pb-1 pt-4 text-[12.5px] font-semibold text-yazi-2">Davet bekleyenler</h3>
      <ul className="divide-y divide-cizgi">
        {l.veri.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{x.ad}</span>
              <span className="block truncate text-[12.5px] text-soluk">{ROLLER[x.rol]} · {x.eposta}</span>
              <span className="block text-[12.5px] text-soluk">Eklendi: {goreli(x.olusturma)} · henüz şifre belirlemedi</span>
            </span>
            <Dugme boyut="kucuk" onClick={() => kopyala(girisMetni(firma, x.ad, x.eposta))}>Giriş bilgisini kopyala</Dugme>
            <Dugme boyut="kucuk" tur="sade" onClick={() => geriAl(x)}>Geri al</Dugme>
          </li>
        ))}
      </ul>
    </div>
  )
}

const TUM_SUBE = ['yonetici', 'muhasebe'] // şube seçilse de bütün şubeleri görür

export default function Ayarlar() {
  const { firma, veri, demo, kullanici } = useOturum()
  const p = useListe('profiller', { sirala: ['ad', true] })
  const sb = useSubeler()
  const [pencere, setPencere] = useState(null) // 'firma' | 'calisan'

  const guncelle = async (id, alanlar) => {
    try {
      await veri.guncelle('profiller', id, alanlar)
      bildir('Kullanıcı güncellendi')
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    }
  }

  return (
    <>
      <SayfaBaslik baslik="Ayarlar" />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Kart baslik="Firma" sag={<Dugme boyut="kucuk" ikon="kalem" onClick={() => setPencere('firma')}>Düzenle</Dugme>}>
          <Bilgiler satirlar={[['Ad', firma.ad], ['Unvan', firma.unvan], ['Adres', firma.adres], ['Telefon', firma.telefon], ['E-posta', firma.eposta], ['Web sitesi', firma.site?.replace(/^https?:\/\//, '')], ['Uygulama adresi', firma.alanAdi]]} />
          <p className="mt-3 text-[12.5px] text-soluk">Bu bilgiler giriş sayfasında, müşteri raporlarında, tekliflerde ve etiketlerde görünür.</p>
        </Kart>

        <Kart baslik="Kullanıcılar" govde="" sag={<Dugme boyut="kucuk" ikon="arti" onClick={() => setPencere('calisan')}>Çalışan ekle</Dugme>}>
          {p.hata ? (
            <div className="p-5"><HataKutusu metin={p.hata} /></div>
          ) : p.yukleniyor ? (
            <Yukleniyor />
          ) : (
            <ul className="divide-y divide-cizgi">
              {p.veri.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className={sb.coklu ? 'min-w-0 basis-full' : 'min-w-0 flex-1'}>
                    <span className="block font-medium">{k.ad}{k.id === kullanici.id && <span className="font-normal text-soluk"> · siz</span>}</span>
                    <span className="block truncate text-[12.5px] text-soluk">{[ROLLER[k.rol], k.eposta].filter(Boolean).join(' · ')}</span>
                  </span>
                  {!k.aktif && <Rozet ton="cizgi">Kapalı</Rozet>}
                  <label className="sr-only" htmlFor={`rol-${k.id}`}>{k.ad} rolü</label>
                  <select id={`rol-${k.id}`} className="girdi h-8 w-36 text-[13px]" value={k.rol} disabled={k.id === kullanici.id} onChange={(e) => guncelle(k.id, { rol: e.target.value })}>
                    {Object.entries(ROLLER).map(([v, ad]) => (
                      <option key={v} value={v}>{ad}</option>
                    ))}
                  </select>
                  {sb.coklu && (
                    <select aria-label={`${k.ad} şubesi`} className="girdi h-8 w-40 text-[13px]" value={TUM_SUBE.includes(k.rol) ? '' : (k.sube_id ?? '')} disabled={TUM_SUBE.includes(k.rol)} onChange={(e) => guncelle(k.id, { sube_id: e.target.value || null })}>
                      <option value="">Bütün şubeler</option>
                      {sb.subeler.map((s) => (
                        <option key={s.id} value={s.id}>{s.ad}</option>
                      ))}
                    </select>
                  )}
                  <Dugme boyut="kucuk" disabled={k.id === kullanici.id} onClick={() => guncelle(k.id, { aktif: !k.aktif })}>
                    {k.aktif ? 'Hesabı kapat' : 'Hesabı aç'}
                  </Dugme>
                </li>
              ))}
            </ul>
          )}
          <Davetler />
          <p className="border-t border-cizgi px-5 py-3 text-[12.5px] text-soluk">
            Eklenen çalışan ilk girişte e-postasına gelen kodla şifresini belirler. Kapatılan hesap giriş yapamaz; kendi hesabınızın rolü buradan değişmez.
            {sb.coklu && ' Şubesi seçilen çalışan bütün şubelerin stoğunu görür; stok işlemini ve satışı yalnız kendi şubesi için yapar. Yönetici ve muhasebe bütün şubelerde işlem yapar.'}
          </p>
        </Kart>


        <VeriYedegi />

        {demo && (
          <Kart baslik="Demo verisi">
            <p className="text-[13.5px] text-yazi-2">Bütün kayıtlar kurgusaldır ve yalnız bu tarayıcıda tutulur. Sıfırlarsanız eklediğiniz kayıtlar silinir, başlangıçtaki örnekler geri gelir.</p>
            <Dugme
              className="mt-4"
              tur="tehlike"
              onClick={() => {
                if (confirm('Demo verisi başlangıç haline dönsün mü?')) {
                  veri.sifirla()
                  bildir('Demo verisi sıfırlandı')
                }
              }}
            >
              Demo verisini sıfırla
            </Dugme>
          </Kart>
        )}
      </div>
      {pencere === 'firma' && <FirmaPenceresi kapat={() => setPencere(null)} />}
      {pencere === 'calisan' && <CalisanPenceresi kapat={() => setPencere(null)} />}
    </>
  )
}
