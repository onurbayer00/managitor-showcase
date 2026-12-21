import { useRef, useState } from 'react'
import { useOturum, useListe } from '../../lib/oturum'
import { gunISO, hataMetni, tarihKisa } from '../../lib/bicim'
import { Alan, Bos, Dugme, HataKutusu, Kart, Pencere, Rozet, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import Ikon from '../../ui/Ikon'
import { gorselHazirla } from './gorsel'

export const DUGMELER = { yok: 'Düğme yok', randevu: 'Randevu al', whatsapp: 'WhatsApp’tan yaz', baglanti: 'Bağlantı' }

export function kampanyaDurumu(k, bugun = gunISO()) {
  if (!k.yayinda) return { ad: 'Taslak', ton: 'cizgi' }
  if (k.bitis && k.bitis < bugun) return { ad: 'Süresi doldu', ton: 'uyari' }
  if (k.baslangic && k.baslangic > bugun) return { ad: `${tarihKisa(k.baslangic)} başlıyor`, ton: 'notr' }
  return { ad: 'Sitede', ton: 'iyi' }
}

export default function Kampanyalar() {
  const { veri } = useOturum()
  const l = useListe('kampanyalar', { sirala: ['sira', true], limit: 200 })
  const [acik, setAcik] = useState(null)
  const liste = l.veri ?? []
  const sitede = liste.filter((k) => kampanyaDurumu(k).ton === 'iyi').length

  const tasi = async (i, yon) => {
    const a = liste[i]
    const b = liste[i + yon]
    if (!a || !b) return
    try {
      // Sıra numaraları çakışabilir; listedeki konumu esas alıp yeniden numaralandırılır
      const yeni = [...liste]
      ;[yeni[i], yeni[i + yon]] = [b, a]
      for (const [j, k] of yeni.entries()) if (k.sira !== j + 1) await veri.guncelle('kampanyalar', k.id, { sira: j + 1 })
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    }
  }

  return (
    <>
      <Kart
        baslik="Kampanyalar"
        sag={
          <span className="flex items-center gap-3">
            <span className="text-[12.5px] text-soluk">{liste.length ? `${sitede} tanesi sitede` : ''}</span>
            <Dugme boyut="kucuk" tur="ana" ikon="arti" onClick={() => setAcik({})}>Kampanya ekle</Dugme>
          </span>
        }
        govde=""
      >
        {l.hata ? (
          <div className="p-5"><HataKutusu metin={l.hata} /></div>
        ) : l.yukleniyor ? (
          <Yukleniyor />
        ) : liste.length ? (
          <ul className="divide-y divide-cizgi">
            {liste.map((k, i) => {
              const d = kampanyaDurumu(k)
              return (
                <li key={k.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="flex flex-col">
                    <button type="button" disabled={i === 0} onClick={() => tasi(i, -1)} className="grid size-7 place-items-center rounded text-soluk hover:bg-yuzey-2 hover:text-yazi disabled:opacity-30" aria-label={`${k.baslik} yukarı`}>
                      <Ikon ad="yukari" />
                    </button>
                    <button type="button" disabled={i === liste.length - 1} onClick={() => tasi(i, 1)} className="grid size-7 place-items-center rounded text-soluk hover:bg-yuzey-2 hover:text-yazi disabled:opacity-30" aria-label={`${k.baslik} aşağı`}>
                      <Ikon ad="asagi" />
                    </button>
                  </div>
                  <button type="button" onClick={() => setAcik(k)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                    <span className="hidden aspect-[4/3] w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-yuzey-2 text-silik sm:grid">
                      {k.gorsel ? <img src={k.gorsel} alt="" className="size-full object-cover" /> : <Ikon ad="resim" className="size-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="mb-1 block sm:hidden"><Rozet ton={d.ton}>{d.ad}</Rozet></span>
                      <span className="block font-medium sm:truncate">{k.baslik}</span>
                      <span className="line-clamp-2 text-[12.5px] text-soluk">{k.metin}</span>
                      <span className="mt-1 block text-[12px] text-soluk">
                        {k.baslangic || k.bitis ? `${k.baslangic ? tarihKisa(k.baslangic) : 'Şimdi'} – ${k.bitis ? tarihKisa(k.bitis) : 'süresiz'}` : 'Süresiz'}
                        {k.dugme !== 'yok' && ` · ${DUGMELER[k.dugme]}`}
                      </span>
                    </span>
                    <span className="hidden shrink-0 sm:block"><Rozet ton={d.ton}>{d.ad}</Rozet></span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <Bos baslik="Kampanya yok" metin="Eklediğiniz kampanya, yayına aldığınız anda sitenin kampanyalar bölümünde görünür." eylem={<Dugme ikon="arti" onClick={() => setAcik({})}>Kampanya ekle</Dugme>} />
        )}
      </Kart>
      <p className="mt-3 text-[12.5px] text-soluk">Sitede yukarıdan aşağı bu sırayla görünür. Bitiş tarihi geçen kampanya siteden kendiliğinden kalkar.</p>
      {acik && <KampanyaPenceresi k={acik.id ? acik : null} sira={liste.length + 1} kapat={() => setAcik(null)} />}
    </>
  )
}

function KampanyaPenceresi({ k, sira, kapat }) {
  const { veri, firma } = useOturum()
  const [f, setF] = useState({
    baslik: k?.baslik ?? '', metin: k?.metin ?? '', gorsel: k?.gorsel ?? null, dugme: k?.dugme ?? 'randevu', baglanti: k?.baglanti ?? '',
    baslangic: k?.baslangic ?? '', bitis: k?.bitis ?? '', yayinda: k?.yayinda ?? false,
  })
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const [yukleniyor, setYukleniyor] = useState(false)
  const dosya = useRef(null)
  const d = (a) => (e) => setF((x) => ({ ...x, [a]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }))
  const baglantiHatasi = f.dugme === 'baglanti' && !/^https:\/\/\S+\.\S+/.test(f.baglanti.trim())
  const tarihHatasi = f.baslangic && f.bitis && f.bitis < f.baslangic
  const gecerli = f.baslik.trim().length >= 3 && !baglantiHatasi && !tarihHatasi && !yukleniyor

  const gorselSec = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setYukleniyor(true)
    setHata(null)
    try {
      // Demo tarayıcıda saklandığı için görsel daha küçük tutulur
      const g = await gorselHazirla(file, veri.canli ? {} : { enGenis: 1000, kalite: 0.72, enFazla: 350 * 1024 })
      const adres = await veri.dosyaYukle('site', `kampanya/${gunISO().slice(0, 4)}/${crypto.randomUUID()}.${g.uzanti}`, g.blob)
      if (f.gorsel && f.gorsel !== k?.gorsel) veri.dosyaSil('site', f.gorsel).catch(() => {})
      setF((x) => ({ ...x, gorsel: adres }))
    } catch (err) {
      setHata(hataMetni(err))
    } finally {
      setYukleniyor(false)
    }
  }

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const alanlar = {
        baslik: f.baslik.trim(), metin: f.metin.trim() || null, gorsel: f.gorsel, dugme: f.dugme, baglanti: f.dugme === 'baglanti' ? f.baglanti.trim() : null,
        baslangic: f.baslangic || null, bitis: f.bitis || null, yayinda: f.yayinda,
      }
      if (k) {
        await veri.guncelle('kampanyalar', k.id, alanlar)
        if (k.gorsel && k.gorsel !== f.gorsel) veri.dosyaSil('site', k.gorsel).catch(() => {})
      } else await veri.ekle('kampanyalar', { ...alanlar, sira })
      bildir(f.yayinda ? 'Kampanya kaydedildi, yayında' : 'Kampanya taslak olarak kaydedildi')
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
    } finally {
      setBekle(false)
    }
  }
  const sil = async () => {
    if (!confirm(`“${k.baslik}” silinsin mi? Sitedeyse siteden de kalkar.`)) return
    try {
      await veri.sil('kampanyalar', k.id)
      if (k.gorsel) veri.dosyaSil('site', k.gorsel).catch(() => {})
      bildir('Kampanya silindi')
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
    }
  }

  return (
    <Pencere
      acik
      kapat={kapat}
      genis
      baslik={k ? 'Kampanyayı düzenle' : 'Kampanya ekle'}
      alt={
        <>
          {k && <Dugme tur="tehlike" ikon="cop" onClick={sil} className="mr-auto">Sil</Dugme>}
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme>
        </>
      }
    >
      <div className="space-y-6">
        {hata && <HataKutusu metin={hata} />}
        <Alan etiket="Başlık" zorunlu ipucu={`${f.baslik.length}/80 · Kampanyanın ne olduğunu söylesin.`}>
          <input className="girdi" maxLength={80} value={f.baslik} onChange={d('baslik')} placeholder="Ör. Kış lastiğinde montaj ve balans bizden" />
        </Alan>
        <Alan etiket="Açıklama" ipucu={`${f.metin.length}/400 · Koşulları ve süreyi açıkça yazın.`}>
          <textarea className="girdi" rows={3} maxLength={400} value={f.metin} onChange={d('metin')} />
        </Alan>

        <div>
          <p className="mb-1.5 text-[12.5px] font-medium text-yazi-2">Görsel</p>
          <div className="flex flex-wrap items-center gap-4">
            <span className="grid aspect-[4/3] w-40 place-items-center overflow-hidden rounded-lg border border-cizgi bg-yuzey-2 text-silik">
              {f.gorsel ? <img src={f.gorsel} alt="Kampanya görseli önizlemesi" className="size-full object-cover" /> : <Ikon ad="resim" className="size-6" />}
            </span>
            <div className="space-y-2">
              <input ref={dosya} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={gorselSec} tabIndex={-1} aria-hidden="true" />
              <div className="flex flex-wrap gap-2">
                <Dugme boyut="kucuk" ikon="resim" disabled={yukleniyor} onClick={() => dosya.current?.click()}>{yukleniyor ? 'Yükleniyor…' : f.gorsel ? 'Değiştir' : 'Görsel seç'}</Dugme>
                {f.gorsel && <Dugme boyut="kucuk" tur="sade" onClick={() => setF((x) => ({ ...x, gorsel: null }))}>Kaldır</Dugme>}
              </div>
              <p className="max-w-[32ch] text-[12px] text-soluk">JPG, PNG ya da WebP. Yüklenmeden önce küçültülür. Yatay (4:3) görsel en iyi sonucu verir.</p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Başlangıç" ipucu="Boşsa yayına alınınca">
            <input type="date" className="girdi" value={f.baslangic} onChange={d('baslangic')} />
          </Alan>
          <Alan etiket="Bitiş" ipucu="Boşsa süresiz" hata={tarihHatasi ? 'Bitiş başlangıçtan önce olamaz.' : null}>
            <input type="date" className="girdi" value={f.bitis} onChange={d('bitis')} />
          </Alan>
        </div>

        <Secenek etiket="Kampanyadaki düğme" secenekler={Object.entries(DUGMELER)} deger={f.dugme} onSec={d('dugme')} />
        {f.dugme === 'baglanti' && (
          <Alan etiket="Bağlantı adresi" zorunlu hata={f.baglanti && baglantiHatasi ? 'https:// ile başlayan tam adres yazın.' : null}>
            <input className="girdi" inputMode="url" value={f.baglanti} onChange={d('baglanti')} placeholder="https://" />
          </Alan>
        )}
        {f.dugme === 'whatsapp' && <p className="-mt-3 text-[12.5px] text-soluk">Ziyaretçi firmanın WhatsApp hattına kampanya adıyla yazar ({firma.telefon}).</p>}

        <label className="flex items-start gap-3 rounded-lg border border-cizgi-2 px-4 py-3 text-[14px]">
          <input type="checkbox" checked={f.yayinda} onChange={d('yayinda')} className="mt-0.5 size-4 accent-yazi" />
          <span>
            <span className="block font-medium">Yayında</span>
            <span className="text-[12.5px] text-soluk">İşaretli değilse taslak kalır, sitede görünmez.</span>
          </span>
        </label>
      </div>
    </Pencere>
  )
}
