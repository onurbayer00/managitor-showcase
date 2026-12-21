/* Ürün ekleme ve düzenleme (yalnız yönetici). Alanlar türe göre değişir. */

import { useState } from 'react'
import { useOturum } from '../../lib/oturum'
import { hataMetni, sayi, sayiOku } from '../../lib/bicim'
import { Alan, Dugme, HataKutusu, Pencere, Secenek, bildir } from '../../ui/parcalar'
import { AKU_TIPLERI, MALZEMELER, MEVSIMLER, SINIFLAR, TURLER } from './urun-kurallar'

const secenek = (o) => Object.entries(o).map(([k, ad]) => <option key={k} value={k}>{ad}</option>)

export default function UrunFormu({ kayit, alis, maliyetId, ilkTur, kapat }) {
  const { veri, firma } = useOturum()
  const [f, setF] = useState(() => ({
    tur: kayit?.tur ?? ilkTur, marka: kayit?.marka ?? '', model: kayit?.model ?? '', ebat: kayit?.ebat ?? '', mevsim: kayit?.mevsim ?? 'kis', sinif: kayit?.sinif ?? 'binek', yuk_hiz: kayit?.yuk_hiz ?? '',
    ah: kayit?.ah ?? '', cca: kayit?.cca ?? '', aku_tipi: kayit?.aku_tipi ?? 'standart', jant_inc: kayit?.jant_inc ? sayi(kayit.jant_inc) : '', bijon: kayit?.bijon ?? '', malzeme: kayit?.malzeme ?? 'celik',
    fiyat: kayit ? sayi(kayit.fiyat, 2) : '', alis: alis ? sayi(alis, 2) : '',
  }))
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const d = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }))
  const L = f.tur === 'lastik', A = f.tur === 'aku', J = f.tur === 'jant'
  const gecerli = f.marka.trim().length >= 2 && sayiOku(f.fiyat) != null && (L ? f.ebat.trim().length >= 4 : A ? sayiOku(f.ah) > 0 : sayiOku(f.jant_inc) > 0)

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const alanlar = {
        tur: f.tur, marka: f.marka.trim(), model: f.model.trim() || null, fiyat: sayiOku(f.fiyat),
        ebat: L ? f.ebat.trim().toUpperCase() : null, mevsim: L ? f.mevsim : null, sinif: L ? f.sinif : null, yuk_hiz: L ? f.yuk_hiz.trim().toUpperCase() || null : null,
        ah: A ? Math.round(sayiOku(f.ah)) : null, cca: A && sayiOku(f.cca) ? Math.round(sayiOku(f.cca)) : null, aku_tipi: A ? f.aku_tipi : null,
        jant_inc: J ? sayiOku(f.jant_inc) : null, bijon: J ? f.bijon.trim().toLowerCase() || null : null, malzeme: J ? f.malzeme : null,
      }
      const u = kayit ? await veri.guncelle('urunler', kayit.id, alanlar) : await veri.ekle('urunler', alanlar)
      const a = sayiOku(f.alis)
      if (a != null && a !== alis) {
        if (maliyetId) await veri.guncelle('urun_maliyetleri', maliyetId, { alis: a })
        else await veri.ekle('urun_maliyetleri', { urun_id: u.id, alis: a })
      }
      bildir(kayit ? 'Ürün güncellendi' : 'Ürün eklendi; adedini ürünü açıp “Giriş ya da sayım” ile yazın')
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
      setBekle(false)
    }
  }
  return (
    <Pencere acik kapat={kapat} baslik={kayit ? 'Ürünü düzenle' : 'Ürün ekle'} alt={<><Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme></>}>
      <div className="space-y-4">
        {hata && <HataKutusu metin={hata} />}
        {!kayit && firma.urunTurleri.length > 1 && <Secenek etiket="Tür" secenekler={firma.urunTurleri.map((t) => [t, TURLER[t].ad])} deger={f.tur} onSec={d('tur')} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Alan etiket="Marka" zorunlu><input className="girdi" value={f.marka} onChange={d('marka')} /></Alan>
          <Alan etiket="Model"><input className="girdi" value={f.model} onChange={d('model')} /></Alan>
          {L && (
            <>
              <Alan etiket="Ebat" zorunlu><input className="girdi tnum uppercase" value={f.ebat} onChange={d('ebat')} placeholder="205/55 R16" /></Alan>
              <Alan etiket="Yük ve hız"><input className="girdi tnum uppercase" value={f.yuk_hiz} onChange={d('yuk_hiz')} placeholder="91H" /></Alan>
              <Alan etiket="Mevsim"><select className="girdi" value={f.mevsim} onChange={d('mevsim')}>{secenek(MEVSIMLER)}</select></Alan>
              <Alan etiket="Araç"><select className="girdi" value={f.sinif} onChange={d('sinif')}>{secenek(SINIFLAR)}</select></Alan>
            </>
          )}
          {A && (
            <>
              <Alan etiket="Kapasite (Ah)" zorunlu><input className="girdi tnum" inputMode="numeric" value={f.ah} onChange={d('ah')} /></Alan>
              <Alan etiket="Marş gücü (A, EN)"><input className="girdi tnum" inputMode="numeric" value={f.cca} onChange={d('cca')} /></Alan>
              <Alan etiket="Tip"><select className="girdi" value={f.aku_tipi} onChange={d('aku_tipi')}>{secenek(AKU_TIPLERI)}</select></Alan>
            </>
          )}
          {J && (
            <>
              <Alan etiket="Çap (inç)" zorunlu><input className="girdi tnum" inputMode="decimal" value={f.jant_inc} onChange={d('jant_inc')} /></Alan>
              <Alan etiket="Bijon"><input className="girdi tnum" value={f.bijon} onChange={d('bijon')} placeholder="5x112" /></Alan>
              <Alan etiket="Malzeme"><select className="girdi" value={f.malzeme} onChange={d('malzeme')}>{secenek(MALZEMELER)}</select></Alan>
            </>
          )}
        </div>
        <div className="grid gap-4 border-t border-cizgi pt-4 sm:grid-cols-2">
          <Alan etiket="Satış fiyatı (KDV dahil)" zorunlu><input className="girdi tnum text-right" inputMode="decimal" value={f.fiyat} onChange={d('fiyat')} placeholder="0,00" /></Alan>
          <Alan etiket="Alış fiyatı (KDV hariç)" ipucu="Yalnız yönetici ve muhasebe görür."><input className="girdi tnum text-right" inputMode="decimal" value={f.alis} onChange={d('alis')} placeholder="0,00" /></Alan>
        </div>
      </div>
    </Pencere>
  )
}
