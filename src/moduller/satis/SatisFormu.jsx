/* Satış girişi: müşteri (isteğe bağlı), stoktan ürün, hizmet kalemleri, ödeme. Kaydedilince stok düşer. */

import { useEffect, useMemo, useState } from 'react'
import { useOturum, useListe } from '../../lib/oturum'
import { useSubeler } from '../../lib/sube'
import { git } from '../../lib/rota'
import { gunISO, hataMetni, para } from '../../lib/bicim'
import { Alan, Dugme, HataKutusu, Pencere, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { AracMusteriAlanlari, musteriAracHazirla, useAracMusteri } from '../musteriler/musteri-yardim'
import { useSadakat } from '../musteriler/sadakat'
import { hesapla } from '../teklifler/teklif-hesap'
import { KalemListesi, useKalemler } from '../teklifler/Kalemler'
import UrunSecici from '../stok/UrunSecici'
import { aractanSuzgec, ebatInc, urunAdi, varsayilanAdet } from '../stok/urun-kurallar'
import { useStok } from '../stok/stok-veri'
import { ODEMELER } from './satis-hesap'

/** ilk: { teklif: id } tekliften, { urun: id } stok ekranından */
export default function SatisFormu({ ilk, kapat }) {
  const { veri } = useOturum()
  const stok = useStok()
  const [hazir, setHazir] = useState(null)
  useEffect(() => {
    if (stok.yukleniyor || hazir) return
    const yukle = async () => {
      if (ilk.teklif) {
        const t = await veri.getir('teklifler', ilk.teklif).catch(() => null)
        if (t) return setHazir({ teklif: t, kalemler: t.kalemler.map((k) => ({ ...k, fiyat: t.kdv_dahil ? Number(k.fiyat) : Math.round(k.fiyat * (1 + k.kdv / 100) * 100) / 100 })), musteri: { plaka: t.plaka, ad: t.ad, telefon: t.telefon } })
      }
      const u = ilk.urun && stok.urunler.find((x) => x.id === ilk.urun)
      setHazir({ kalemler: u ? [{ urun_id: u.id, grup: u.tur, inc: u.tur === 'lastik' ? ebatInc(u.ebat) : undefined, ad: urunAdi(u), adet: varsayilanAdet(u), birim: 'adet', fiyat: u.fiyat, iskonto: 0, kdv: u.kdv }] : null, musteri: null })
    }
    yukle()
  }, [stok.yukleniyor, stok.urunler, hazir, ilk, veri])
  if (!hazir) return <Pencere acik genis kapat={kapat} baslik="Satış gir"><Yukleniyor /></Pencere>
  return <Form hazir={hazir} stok={stok} kapat={kapat} />
}

function Form({ hazir, stok, kapat }) {
  const { veri } = useOturum()
  const s = useSubeler()
  const fl = useListe('fiyat_listesi', { esit: { aktif: true }, sirala: ['sira', true], limit: 1000 })
  const fiyatlar = fl.veri ?? []
  const [kimlik, setKimlik] = useState(hazir.musteri ? 'musteri' : 'perakende')
  const am = useAracMusteri(hazir.musteri ?? {}, { plakaZorunlu: false })
  const k = useKalemler(hazir.kalemler, null, fiyatlar)
  const [odeme, setOdeme] = useState('kart')
  const [subeId, setSubeId] = useState(null)
  const sube = s.subeler.find((x) => x.id === subeId) ?? s.varsayilan
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const h = hesapla(k.sayisal, true)
  const arac = am.d.bulunan
  const ilkSuzgec = useMemo(() => aractanSuzgec(kimlik === 'musteri' ? arac : null), [arac, kimlik])
  const seviye = useSadakat().harita.get(arac?.musteri_id)?.seviye
  const yetmeyen = k.sayisal.filter((x) => x.urun_id && (stok.urunler.find((u) => u.id === x.urun_id)?.subeler.get(sube?.id)?.adet ?? 0) < x.adet)
  const gecerli = k.gecerli && !yetmeyen.length && sube && (kimlik === 'musteri' ? am.gecerli : odeme !== 'cari')

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const m = kimlik === 'musteri' ? await musteriAracHazirla(veri, am.deger) : {}
      const kisi = kimlik === 'musteri' ? { musteri_id: m.musteri_id, ad: am.deger.ad, telefon: am.deger.telefon, plaka: am.deger.plaka } : {}
      const x = await veri.cagir('satis_kaydet', { p: { sube_id: sube.id, odeme, teklif_id: hazir.teklif?.id ?? null, ...kisi, kalemler: k.sayisal } })
      bildir(`${x.kod} kaydedildi: ${para(x.toplam)}`)
      kapat()
      git(`/satislar?ac=${x.id}&gun=${gunISO()}`)
    } catch (e) {
      setHata(hataMetni(e))
      setBekle(false)
    }
  }

  return (
    <Pencere
      acik
      genis
      kapat={kapat}
      baslik="Satış gir"
      ust={hazir.teklif ? `${hazir.teklif.kod} teklifinden` : null}
      alt={
        <>
          <span className="mr-auto text-[13.5px]">Toplam <span className="tnum font-medium">{para(h.toplam)}</span></span>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Satışı kaydet</Dugme>
        </>
      }
    >
      <div className="space-y-7">
        {hata && <HataKutusu metin={hata} />}
        {s.coklu && s.hepsi && (
          <Alan etiket="Şube" className="sm:w-64"><select className="girdi" value={sube?.id ?? ''} onChange={(e) => setSubeId(e.target.value)}>{s.subeler.map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}</select></Alan>
        )}
        <section className="space-y-4">
          <Secenek etiket="Müşteri" secenekler={[['perakende', 'Perakende (kayıtsız)'], ['musteri', 'Müşteri adına']]} deger={kimlik} onSec={(v) => (setKimlik(v), v === 'perakende' && odeme === 'cari' && setOdeme('kart'))} />
          {kimlik === 'musteri' && <AracMusteriAlanlari am={am} />}
        </section>
        <section className="space-y-3">
          <h3 className="text-[13.5px] font-semibold">Stoktan ürün seç{s.coklu && sube ? ` · ${sube.ad}` : ''}</h3>
          <UrunSecici key={kimlik === 'musteri' ? (arac?.id ?? 'yok') : 'yok'} onEkle={k.urunEkle} subeId={sube?.id} ilkSuzgec={ilkSuzgec} />
        </section>
        <KalemListesi k={k} fiyatlar={fiyatlar} seviye={kimlik === 'musteri' ? seviye : null} />
        {yetmeyen.length > 0 && <p className="text-[13px] text-kotu">{sube?.ad && s.coklu ? `${sube.ad} stoğunda` : 'Stokta'} yeterli yok: {yetmeyen.map((x) => x.ad).join(', ')}</p>}
        <Secenek etiket="Ödeme" secenekler={Object.entries(ODEMELER).filter(([x]) => x !== 'cari' || kimlik === 'musteri')} deger={odeme} onSec={setOdeme} />
      </div>
    </Pencere>
  )
}
