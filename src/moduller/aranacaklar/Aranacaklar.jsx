import { useState } from 'react'
import { useOturum } from '../../lib/oturum'
import { Bag, git } from '../../lib/rota'
import { goreli, gunEkle, gunFarki, gunISO, gunUzun, hataMetni, tarihKisa, telefonGoster, telLink, waLink } from '../../lib/bicim'
import { Alan, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Secenek, SayfaBaslik, Yukleniyor, bildir } from '../../ui/parcalar'
import { AracMusteriAlanlari, musteriAracHazirla, useAracMusteri } from '../musteriler/musteri-yardim'
import { KONULAR, SONUCLAR, aramaMesaji, useAranacaklar } from './aranacak-kurallar'
import { randevuAdresi } from '../randevular/randevu-kurallar'
import { erisir } from '../index'

function zaman(k) {
  const bugun = gunISO()
  // "Uzun süredir gelmeyen"de bekleme süresi anlamsız; neden satırı son işlemi zaten söylüyor
  if (k.konu === 'gelmeyen') return null
  if (k.tarih < bugun) return `${gunFarki(k.tarih, bugun)} gündür bekliyor`
  if (k.tarih === bugun) return 'bugün'
  return tarihKisa(k.tarih)
}

export default function Aranacaklar() {
  const { firma, kullanici } = useOturum()
  const { liste, planli, yukleniyor, hata } = useAranacaklar()
  const [konu, setKonu] = useState('tumu')
  const [secili, setSecili] = useState(null)
  const [yeni, setYeni] = useState(false)
  const cipler = [
    { id: 'tumu', ad: 'Tümü', sayi: liste.length },
    ...Object.entries(KONULAR)
      .map(([id, ad]) => ({ id, ad, sayi: liste.filter((k) => k.konu === id).length }))
      .filter((c) => c.sayi || c.id === konu),
    { id: 'planli', ad: 'Planlı', sayi: planli.length },
  ]
  const gorunen = konu === 'tumu' ? liste : konu === 'planli' ? planli : liste.filter((k) => k.konu === konu)

  return (
    <>
      <SayfaBaslik
        baslik="Aranacaklar"
        alt={yukleniyor ? null : liste.length ? `${liste.length} kişi aranmayı bekliyor` : 'Bugün aranacak kimse yok'}
        sag={<Dugme tur="ana" ikon="arti" onClick={() => setYeni(true)}>Hatırlatma ekle</Dugme>}
      />
      <div className="mb-4">
        <Cipler secenekler={cipler} deger={konu} onSec={setKonu} />
      </div>
      <Kart govde="">
        {hata ? (
          <div className="p-5"><HataKutusu metin={hata} /></div>
        ) : yukleniyor ? (
          <Yukleniyor />
        ) : gorunen.length ? (
          <ul className="divide-y divide-cizgi">
            {gorunen.map((k) => (
              <li key={k.anahtar} className="flex flex-col gap-3 px-5 py-3.5 md:flex-row md:items-center md:gap-5">
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-soluk">
                    {[KONULAR[k.konu], konu === 'planli' ? gunUzun(k.tarih) : zaman(k)].filter(Boolean).join(' · ')}
                  </p>
                  <p className="truncate font-medium">
                    {k.yol ? <Bag to={k.yol} className="hover:underline hover:underline-offset-4">{k.ad}</Bag> : k.ad}
                    {k.plaka && <span className="tnum font-normal text-soluk"> · {k.plaka}</span>}
                  </p>
                  <p className="text-[13px] text-yazi-2">{k.neden}</p>
                  {k.sonDeneme && (
                    <p className="mt-0.5 text-[12px] text-uyari">
                      {k.deneme > 0 ? `${k.deneme} kez ulaşılamadı` : SONUCLAR[k.sonDeneme.sonuc]?.ad}
                      {k.sonDeneme.notu && <span className="text-soluk"> · “{k.sonDeneme.notu}”</span>}
                      <span className="text-soluk"> · {goreli(k.sonDeneme.guncelleme ?? k.sonDeneme.olusturma)}</span>
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Dugme as="a" boyut="kucuk" href={telLink(k.telefon)} ikon="telefon" aria-label={`${k.ad} ara, ${telefonGoster(k.telefon)}`}>
                    <span className="tnum">{telefonGoster(k.telefon)}</span>
                  </Dugme>
                  <Dugme as="a" boyut="kucuk" href={waLink(k.telefon, aramaMesaji(k, firma, kullanici.ad))} target="_blank" rel="noopener noreferrer" ikon="whatsapp">WhatsApp</Dugme>
                  <Dugme boyut="kucuk" onClick={() => setSecili(k)}>Sonuç yaz</Dugme>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Bos
            baslik={konu === 'planli' ? 'Planlı hatırlatma yok' : 'Aranacak kimse yok'}
            metin="Liste kendiliğinden dolar: ürünü gelen siparişler, mevsim değişimi yaklaşan lastik oteli müşterileri, değişim önerilen aküler, cevap bekleyen teklifler ve bir yıldır gelmeyen müşteriler."
          />
        )}
      </Kart>
      {!yukleniyor && konu !== 'planli' && planli.length > 0 && (
        <p className="mt-3 text-[12.5px] text-soluk">
          İleri tarihli {planli.length} hatırlatma var.{' '}
          <button type="button" className="underline underline-offset-4 hover:text-yazi" onClick={() => setKonu('planli')}>Göster</button>
        </p>
      )}
      {secili && <SonucPenceresi k={secili} kapat={() => setSecili(null)} />}
      {yeni && <HatirlatmaEkle kapat={() => setYeni(false)} />}
    </>
  )
}

function SonucPenceresi({ k, kapat }) {
  const { veri, firma, kullanici } = useOturum()
  const randevuGorur = erisir('randevular', kullanici.rol)
  const [sonuc, setSonuc] = useState(null)
  const [not, setNot] = useState('')
  const [sonraki, setSonraki] = useState('')
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const sec = (s) => {
    setSonuc(s)
    if (SONUCLAR[s].gun) setSonraki(gunEkle(gunISO(), SONUCLAR[s].gun))
  }
  const kesin = sonuc && SONUCLAR[sonuc].son

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const alanlar = { sonuc, notu: not.trim() || null, sonraki: kesin ? (k.elle?.sonraki ?? null) : sonraki || gunEkle(gunISO(), 1) }
      if (k.elle) await veri.guncelle('aramalar', k.elle.id, { ...alanlar, deneme: (k.elle.deneme ?? 0) + (sonuc === 'ulasilamadi' ? 1 : 0) })
      else await veri.ekle('aramalar', { konu: k.konu, anahtar: k.anahtar, musteri_id: k.musteri_id ?? null, ad: k.ad, telefon: k.telefon, aciklama: k.neden, deneme: sonuc === 'ulasilamadi' ? 1 : 0, ...alanlar })
      // Sipariş: müşteriye ulaşıldıysa siparişe "haber verildi" yazılır
      if (k.konu === 'siparis' && ['ulasildi', 'randevu'].includes(sonuc) && !k.siparis.bildirim_tarihi) await veri.guncelle('siparisler', k.siparis.id, { bildirim_tarihi: new Date().toISOString() })
      bildir(kesin ? `${k.ad}: ${SONUCLAR[sonuc].ad.toLocaleLowerCase('tr')}` : `${k.ad} ${tarihKisa(alanlar.sonraki)} tarihinde yeniden listede`)
      kapat()
      if (sonuc === 'randevu' && randevuGorur) git(randevuAdresi({ ad: k.ad, telefon: k.telefon, plaka: k.plaka, islemler: k.islemler ?? [], ilgili: k.ilgili }))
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
      baslik={k.ad}
      ust={`${KONULAR[k.konu]}${k.plaka ? ` · ${k.plaka}` : ''}`}
      alt={
        <>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!sonuc || bekle} onClick={kaydet}>{sonuc === 'randevu' && randevuGorur ? 'Kaydet ve randevu ver' : 'Kaydet'}</Dugme>
        </>
      }
    >
      <div className="space-y-6">
        {hata && <HataKutusu metin={hata} />}
        <p className="text-[14px] leading-relaxed text-yazi-2">{k.neden}</p>
        <div className="flex flex-wrap gap-2">
          <Dugme as="a" href={telLink(k.telefon)} ikon="telefon"><span>Ara · <span className="tnum">{telefonGoster(k.telefon)}</span></span></Dugme>
          <Dugme as="a" href={waLink(k.telefon, aramaMesaji(k, firma, kullanici.ad))} target="_blank" rel="noopener noreferrer" ikon="whatsapp">WhatsApp</Dugme>
          {k.yol && <Dugme as={Bag} to={k.yol} tur="sade">{k.ilgili?.kod ?? 'Müşteri kartı'}</Dugme>}
        </div>
        <Secenek etiket="Sonuç" zorunlu secenekler={Object.entries(SONUCLAR).map(([v, s]) => [v, s.ad])} deger={sonuc} onSec={sec} />
        {sonuc && !kesin && (
          <Alan etiket="Ne zaman yeniden aranacak?" ipucu={sonraki ? gunUzun(sonraki) : null}>
            <input type="date" className="girdi sm:w-56" min={gunEkle(gunISO(), 1)} value={sonraki} onChange={(e) => setSonraki(e.target.value)} />
          </Alan>
        )}
        <Alan etiket="Not">
          <textarea className="girdi" rows={2} value={not} onChange={(e) => setNot(e.target.value)} placeholder={sonuc === 'ilgilenmiyor' ? 'Ör. Lastiklerini başka yerde değiştirmiş.' : ''} />
        </Alan>
      </div>
    </Pencere>
  )
}

function HatirlatmaEkle({ kapat }) {
  const { veri } = useOturum()
  const am = useAracMusteri({}, { plakaZorunlu: false, telefonZorunlu: true })
  const [aciklama, setAciklama] = useState('')
  const [gun, setGun] = useState(gunISO())
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const gecerli = am.gecerli && aciklama.trim().length >= 3 && gun

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const { musteri_id } = await musteriAracHazirla(veri, am.deger)
      await veri.ekle('aramalar', { konu: 'hatirlatma', anahtar: `elle:${crypto.randomUUID()}`, musteri_id, ad: am.deger.ad, telefon: am.deger.telefon, aciklama: aciklama.trim(), sonraki: gun, sonuc: null, deneme: 0 })
      bildir(`Hatırlatma eklendi · ${tarihKisa(gun)}`)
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
      baslik="Hatırlatma ekle"
      alt={
        <>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme>
        </>
      }
    >
      <div className="space-y-5">
        {hata && <HataKutusu metin={hata} />}
        <AracMusteriAlanlari am={am} />
        <Alan etiket="Ne için aranacak?" zorunlu>
          <textarea className="girdi" rows={2} value={aciklama} onChange={(e) => setAciklama(e.target.value)} placeholder="Ör. Sipariş edilen lastikler gelince haber ver." />
        </Alan>
        <Alan etiket="Hangi gün?" zorunlu ipucu={gunUzun(gun)}>
          <input type="date" className="girdi sm:w-56" min={gunISO()} value={gun} onChange={(e) => setGun(e.target.value)} />
        </Alan>
      </div>
    </Pencere>
  )
}
