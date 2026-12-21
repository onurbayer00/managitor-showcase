import { useMemo, useState } from 'react'
import { useOturum, useListe } from '../../lib/oturum'
import { hataMetni, para, sayi, sayiOku, tarih } from '../../lib/bicim'
import { Alan, Bos, Dugme, HataKutusu, Kart, Pencere, Rozet, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { KDV_ORANLARI } from '../teklifler/teklif-hesap'

const BIRIMLER = ['adet', 'takım', 'işlem', 'saat', 'litre']

export default function Fiyatlar() {
  const { veri } = useOturum()
  const l = useListe('fiyat_listesi', { sirala: ['sira', true], limit: 2000 })
  const [acik, setAcik] = useState(null)
  const [toplu, setToplu] = useState(false)
  const liste = l.veri ?? []
  const kategoriler = useMemo(() => [...new Set(liste.map((f) => f.kategori || 'Diğer'))], [liste])
  const sitedekiler = liste.filter((f) => f.sitede && f.aktif)
  const sonGuncelleme = sitedekiler.reduce((m, f) => (f.guncelleme > m ? f.guncelleme : m), '')

  const siteDegis = async (f) => {
    try {
      await veri.guncelle('fiyat_listesi', f.id, { sitede: !f.sitede })
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13.5px] text-yazi-2">
          {sitedekiler.length} fiyat sitede{sonGuncelleme && <span className="text-soluk"> · sitede “{tarih(sonGuncelleme)} itibarıyla” yazar</span>}
        </p>
        <div className="flex flex-wrap gap-2">
          <Dugme boyut="kucuk" disabled={!liste.length} onClick={() => setToplu(true)}>Toplu fiyat güncelle</Dugme>
          <Dugme boyut="kucuk" tur="ana" ikon="arti" onClick={() => setAcik({})}>Fiyat ekle</Dugme>
        </div>
      </div>
      {l.hata ? (
        <HataKutusu metin={l.hata} />
      ) : l.yukleniyor ? (
        <Kart govde=""><Yukleniyor /></Kart>
      ) : liste.length ? (
        <div className="space-y-5">
          {kategoriler.map((k) => (
            <Kart key={k} baslik={k} govde="">
              <ul className="divide-y divide-cizgi">
                {liste.filter((f) => (f.kategori || 'Diğer') === k).map((f) => (
                  <li key={f.id} className={`flex items-center gap-4 px-5 py-2.5 ${f.aktif ? '' : 'opacity-55'}`}>
                    <button type="button" onClick={() => setAcik(f)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] sm:truncate">{f.ad}</span>
                        {f.aciklama && <span className="block text-[12.5px] text-soluk sm:truncate">{f.aciklama}</span>}
                      </span>
                      {!f.aktif && <Rozet ton="cizgi">Kullanılmıyor</Rozet>}
                      <span className="tnum shrink-0 text-right tnum text-[14px]">
                        {para(f.fiyat)}
                        <span className="block font-sans text-[11.5px] text-soluk">/ {f.birim}</span>
                      </span>
                    </button>
                    <label className="flex shrink-0 items-center gap-2 text-[12.5px] text-soluk">
                      <input type="checkbox" checked={f.sitede} disabled={!f.aktif} onChange={() => siteDegis(f)} className="size-4 accent-yazi" />
                      <span className="max-sm:sr-only">Sitede</span>
                      <span className="sr-only">{f.ad}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </Kart>
          ))}
          <p className="text-[12.5px] text-soluk">Fiyatlar KDV dahil girilir. Teklif hazırlarken bu listeden seçilir; “Sitede” işaretli olanlar web sitesinde görünür.</p>
        </div>
      ) : (
        <Kart>
          <Bos baslik="Fiyat listesi boş" metin="Hizmet ve ürün fiyatlarını ekleyin. Teklif hazırlarken seçilir, isterseniz sitede de görünür." eylem={<Dugme ikon="arti" onClick={() => setAcik({})}>Fiyat ekle</Dugme>} />
        </Kart>
      )}
      {acik && <FiyatPenceresi f={acik.id ? acik : null} kategoriler={kategoriler} sira={liste.length} kapat={() => setAcik(null)} />}
      {toplu && <TopluGuncelle liste={liste} kategoriler={kategoriler} kapat={() => setToplu(false)} />}
    </>
  )
}

function FiyatPenceresi({ f, kategoriler, sira, kapat }) {
  const { veri } = useOturum()
  const [d, setD] = useState({ kategori: f?.kategori ?? kategoriler[0] ?? '', ad: f?.ad ?? '', aciklama: f?.aciklama ?? '', fiyat: f ? sayi(f.fiyat, 2) : '', birim: f?.birim ?? 'adet', kdv: f?.kdv ?? 20, sitede: f?.sitede ?? true, aktif: f?.aktif ?? true })
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const deg = (a) => (e) => setD((x) => ({ ...x, [a]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }))
  const fiyat = sayiOku(d.fiyat)
  const gecerli = d.ad.trim().length >= 2 && fiyat != null && fiyat >= 0

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const alanlar = { kategori: d.kategori.trim() || 'Diğer', ad: d.ad.trim(), aciklama: d.aciklama.trim() || null, fiyat, birim: d.birim, kdv: Number(d.kdv), sitede: d.aktif && d.sitede, aktif: d.aktif }
      if (f) await veri.guncelle('fiyat_listesi', f.id, alanlar)
      else await veri.ekle('fiyat_listesi', { ...alanlar, sira })
      bildir('Fiyat kaydedildi')
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
    } finally {
      setBekle(false)
    }
  }
  const sil = async () => {
    if (!confirm(`“${f.ad}” silinsin mi? Eski tekliflerdeki satırlar değişmez.`)) return
    try {
      await veri.sil('fiyat_listesi', f.id)
      bildir('Fiyat silindi')
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
    }
  }

  return (
    <Pencere
      acik
      kapat={kapat}
      baslik={f ? 'Fiyatı düzenle' : 'Fiyat ekle'}
      alt={
        <>
          {f && <Dugme tur="tehlike" ikon="cop" onClick={sil} className="mr-auto">Sil</Dugme>}
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme>
        </>
      }
    >
      <div className="space-y-5">
        {hata && <HataKutusu metin={hata} />}
        <Alan etiket="Kategori" ipucu="Sitede ve listede bu başlık altında görünür.">
          <input className="girdi" list="fiyat-kategorileri" value={d.kategori} onChange={deg('kategori')} />
        </Alan>
        <datalist id="fiyat-kategorileri">{kategoriler.map((k) => <option key={k} value={k} />)}</datalist>
        <Alan etiket="Ad" zorunlu>
          <input className="girdi" value={d.ad} onChange={deg('ad')} placeholder="Ör. Ön düzen ayarı" />
        </Alan>
        <Alan etiket="Açıklama" ipucu="Neyin dahil olduğu: “4 lastik, sökme–takma ve balans”">
          <input className="girdi" value={d.aciklama} onChange={deg('aciklama')} />
        </Alan>
        <div className="grid gap-4 sm:grid-cols-3">
          <Alan etiket="Fiyat (KDV dahil)" zorunlu hata={d.fiyat && fiyat == null ? 'Sayı yazın: 1.250,00' : null}>
            <input className="girdi tnum text-right tnum" inputMode="decimal" value={d.fiyat} onChange={deg('fiyat')} placeholder="0,00" />
          </Alan>
          <Alan etiket="Birim">
            <select className="girdi" value={d.birim} onChange={deg('birim')}>
              {BIRIMLER.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </Alan>
          <Alan etiket="KDV">
            <select className="girdi" value={d.kdv} onChange={deg('kdv')}>
              {KDV_ORANLARI.map((o) => <option key={o} value={o}>%{o}</option>)}
            </select>
          </Alan>
        </div>
        <div className="space-y-3">
          <label className="flex items-center gap-3 text-[14px]">
            <input type="checkbox" checked={d.aktif} onChange={deg('aktif')} className="size-4 accent-yazi" />
            Kullanılıyor <span className="text-[12.5px] text-soluk">(kaldırılırsa tekliflerde ve sitede görünmez)</span>
          </label>
          <label className="flex items-center gap-3 text-[14px]">
            <input type="checkbox" checked={d.sitede && d.aktif} disabled={!d.aktif} onChange={deg('sitede')} className="size-4 accent-yazi" />
            Sitede göster
          </label>
        </div>
      </div>
    </Pencere>
  )
}

const YUVARLAMA = [['0', 'Kuruşa'], ['10', '10 TL’ye'], ['50', '50 TL’ye'], ['100', '100 TL’ye']]

function TopluGuncelle({ liste, kategoriler, kapat }) {
  const { veri } = useOturum()
  const [kategori, setKategori] = useState('tumu')
  const [yuzde, setYuzde] = useState('')
  const [yuvarla, setYuvarla] = useState('10')
  const [bekle, setBekle] = useState(false)
  const [hata, setHata] = useState(null)
  const oran = sayiOku(yuzde)
  const secili = liste.filter((f) => f.aktif && (kategori === 'tumu' || (f.kategori || 'Diğer') === kategori))
  const yeniFiyat = (f) => {
    const ham = f.fiyat * (1 + oran / 100)
    const y = Number(yuvarla)
    return y ? Math.max(0, Math.round(ham / y) * y) : Math.max(0, Math.round(ham * 100) / 100)
  }
  const gecerli = oran != null && oran !== 0 && oran > -90 && oran <= 300 && secili.length

  const uygula = async () => {
    if (!confirm(`${secili.length} fiyat %${sayi(Math.abs(oran))} ${oran > 0 ? 'artırılsın mı' : 'düşürülsün mü'}?`)) return
    setBekle(true)
    setHata(null)
    try {
      for (const f of secili) await veri.guncelle('fiyat_listesi', f.id, { fiyat: yeniFiyat(f) })
      bildir(`${secili.length} fiyat güncellendi`)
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
      baslik="Toplu fiyat güncelle"
      alt={
        <>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={uygula}>{secili.length} fiyatı güncelle</Dugme>
        </>
      }
    >
      <div className="space-y-5">
        {hata && <HataKutusu metin={hata} />}
        <Alan etiket="Hangi fiyatlar">
          <select className="girdi" value={kategori} onChange={(e) => setKategori(e.target.value)}>
            <option value="tumu">Bütün fiyatlar</option>
            {kategoriler.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </Alan>
        <Alan etiket="Değişim (%)" ipucu="Artış için 10, indirim için -5 yazın." hata={yuzde && oran == null ? 'Sayı yazın' : null}>
          <input className="girdi tnum sm:w-40" inputMode="decimal" value={yuzde} onChange={(e) => setYuzde(e.target.value)} placeholder="10" autoFocus />
        </Alan>
        <Secenek etiket="Yuvarlama" secenekler={YUVARLAMA} deger={yuvarla} onSec={setYuvarla} />
        {gecerli ? (
          <div className="rounded-lg border border-cizgi">
            <p className="border-b border-cizgi px-4 py-2 text-[12.5px] font-medium text-soluk">Önizleme</p>
            <ul className="max-h-72 divide-y divide-cizgi overflow-y-auto">
              {secili.map((f) => (
                <li key={f.id} className="flex items-center gap-3 px-4 py-2 text-[13.5px]">
                  <span className="min-w-0 flex-1 truncate">{f.ad}</span>
                  <span className="tnum text-soluk line-through">{para(f.fiyat)}</span>
                  <span className="tnum w-28 text-right">{para(yeniFiyat(f))}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </Pencere>
  )
}
