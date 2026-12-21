/* CRM ve sadakat: seviyeler ve avantajları, müşterilerin geliş ve alışverişi, uzun süredir gelmeyenler,
   görüşme notları. Geliş ve alışveriş toplamları kayıtlardan kendiliğinden çıkar, elle girilmez. */

import { useMemo, useState } from 'react'
import { useOturum, useListe } from '../../lib/oturum'
import { useFirmaAyar } from '../../lib/firma-ayar'
import { Bag, git, useRota } from '../../lib/rota'
import { denEki, goreli, gunEkle, gunFarki, gunISO, hataMetni, sayi, sayiOku, tarih, telefonGoster, waLink } from '../../lib/bicim'
import { Alan, Arama, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { Liste, ListeBaslik, ListeSatir, useParca } from '../../ui/Liste'
import { tl } from '../../lib/tutar'
import { TURLER as MUSTERI_TURU } from '../musteriler/Musteriler'
import { SADAKAT_AY, useSadakat } from '../musteriler/sadakat'

export const GORUSME_TURU = { telefon: 'Telefon', ziyaret: 'Ziyaret', whatsapp: 'WhatsApp', eposta: 'E-posta', not: 'Not' }
const SEKMELER = [{ id: 'sadakat', ad: 'Sadakat' }, { id: 'gelmeyen', ad: 'Uzun süredir gelmeyenler' }, { id: 'gorusme', ad: 'Görüşmeler' }]
const GELMEYEN_GUN = 180

function Kutu({ etiket, deger, alt }) {
  return (
    <div className="rounded-xl border border-cizgi bg-yuzey p-4">
      <p className="text-[12.5px] text-soluk">{etiket}</p>
      <p className="tnum mt-2 font-display text-[26px] font-medium leading-none tracking-[-0.03em]">{deger}</p>
      {alt && <p className="mt-2 text-[12.5px] text-soluk">{alt}</p>}
    </div>
  )
}

export default function Crm() {
  const { kullanici } = useOturum()
  const { sorgu } = useRota()
  const sekme = SEKMELER.some((x) => x.id === sorgu.get('s')) ? sorgu.get('s') : 'sadakat'
  const m = useListe('musteriler', { limit: 50000, sirala: ['ad', true] })
  const sadakat = useSadakat()
  const [gorusme, setGorusme] = useState(null)
  const [ayar, setAyar] = useState(false)
  const bugun = gunISO()

  const satirlar = useMemo(
    () =>
      (m.veri ?? []).map((x) => {
        const o = sadakat.harita.get(x.id)
        const son = o?.son ?? null
        return { ...x, ziyaret: o?.ziyaret ?? 0, harcama: o?.harcama ?? 0, son, seviye: o?.seviye ?? null, gun: gunFarki(son ?? gunISO(x.olusturma), bugun) }
      }),
    [m.veri, sadakat.harita, bugun],
  )
  const yil = satirlar.filter((x) => x.son && x.gun <= 365)
  const gelmeyen = satirlar.filter((x) => x.gun >= GELMEYEN_GUN)
  const uye = satirlar.filter((x) => x.seviye)
  const harcama = satirlar.reduce((t, x) => t + x.harcama, 0)

  return (
    <>
      <SayfaBaslik
        baslik="CRM ve sadakat"
        sag={
          <>
            {kullanici.rol === 'yonetici' && <Dugme ikon="ayar" onClick={() => setAyar(true)}>Seviyeleri düzenle</Dugme>}
            <Dugme tur="ana" ikon="arti" onClick={() => setGorusme({})}>Görüşme ekle</Dugme>
          </>
        }
      />
      <div className="mb-5"><Cipler etiket="Bölüm" secenekler={SEKMELER.map((x) => ({ ...x, sayi: x.id === 'gelmeyen' && !sadakat.yukleniyor ? gelmeyen.length : null }))} deger={sekme} onSec={(s) => git(`/crm?s=${s}`, { degistir: true })} /></div>
      {m.hata || sadakat.hata ? (
        <HataKutusu metin={m.hata ?? sadakat.hata} />
      ) : m.yukleniyor || sadakat.yukleniyor ? (
        <Kart govde=""><Yukleniyor /></Kart>
      ) : (
        <div className="space-y-5">
          {sekme !== 'gorusme' && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kutu etiket="Kayıtlı müşteri" deger={sayi(satirlar.length)} alt={`${satirlar.filter((x) => x.tur !== 'bireysel').length} kurumsal ve bayi`} />
              <Kutu etiket="Son bir yılda gelen" deger={sayi(yil.length)} alt={`kayıtlıların %${satirlar.length ? Math.round((yil.length / satirlar.length) * 100) : 0} kadarı`} />
              <Kutu etiket="Sadakat seviyesinde" deger={sayi(uye.length)} alt={harcama ? `alışverişin %${Math.round((uye.reduce((t, x) => t + x.harcama, 0) / harcama) * 100)} kadarı` : null} />
              <Kutu etiket="Altı aydır gelmeyen" deger={sayi(gelmeyen.length)} alt="Aranabilir" />
            </div>
          )}
          {sekme === 'sadakat' && <Sadakat satirlar={satirlar} seviyeler={sadakat.liste} harcama={harcama} />}
          {sekme === 'gelmeyen' && <Gelmeyenler liste={gelmeyen} />}
          {sekme === 'gorusme' && <Gorusmeler musteriler={m.veri} />}
        </div>
      )}
      {gorusme && <GorusmeFormu musteriler={m.veri ?? []} ilk={gorusme} kapat={() => setGorusme(null)} />}
      {ayar && <SeviyeAyari kapat={() => setAyar(false)} />}
    </>
  )
}

const IZGARA = 'md:grid-cols-[minmax(0,1.4fr)_6rem_8rem_8rem_8rem_minmax(0,1fr)]'

function Sadakat({ satirlar, seviyeler, harcama }) {
  const [secili, setSecili] = useState('tumu')
  const [ara, setAra] = useState('')
  const m = ara.trim().toLocaleLowerCase('tr')
  const liste = satirlar
    .filter((x) => (secili === 'tumu' ? x.ziyaret > 0 : x.seviye?.id === secili) && (!m || `${x.ad} ${x.telefon ?? ''}`.toLocaleLowerCase('tr').includes(m)))
    .sort((a, b) => b.ziyaret - a.ziyaret || b.harcama - a.harcama)
  const [parca, dahaFazla] = useParca(liste, 30)
  return (
    <>
      <div className="grid gap-3 md:grid-cols-3">
        {seviyeler.map((s) => {
          const uyeler = satirlar.filter((x) => x.seviye?.id === s.id)
          const pay = harcama ? Math.round((uyeler.reduce((t, x) => t + x.harcama, 0) / harcama) * 100) : 0
          const on = secili === s.id
          return (
            <button key={s.id} type="button" aria-pressed={on} onClick={() => setSecili(on ? 'tumu' : s.id)} className={`flex flex-col rounded-xl border bg-yuzey p-4 text-left transition-colors hover:border-yazi ${on ? 'border-yazi' : 'border-cizgi'}`}>
              <span className="flex items-center justify-between gap-3">
                <Rozet ton={s.ton} nokta={false}>{s.ad}</Rozet>
                <span className="text-[12.5px] text-soluk">{SADAKAT_AY} ayda {s.min}+ geliş</span>
              </span>
              <span className="mt-3 flex items-baseline gap-2">
                <span className="tnum font-display text-[26px] font-medium leading-none tracking-[-0.03em]">{uyeler.length}</span>
                <span className="text-[13px] text-soluk">müşteri · alışverişin %{pay} kadarı</span>
              </span>
              <span className="mt-3 block border-t border-cizgi pt-3 text-[13px] leading-snug text-yazi-2">{[s.indirim > 0 && `Ürünlerde %${sayi(s.indirim)} indirim`, s.avantaj].filter(Boolean).join(' · ') || <span className="text-soluk">Avantaj yazılmadı</span>}</span>
            </button>
          )
        })}
      </div>
      <Kart
        baslik={secili === 'tumu' ? 'Müşteriler' : `${seviyeler.find((s) => s.id === secili).ad} müşteriler`}
        sag={<Arama deger={ara} onDegis={setAra} yer="Ad ya da telefon" />}
        govde=""
      >
        {liste.length ? (
          <>
            <ListeBaslik izgara={IZGARA} sutunlar={['Müşteri', 'Seviye', { ad: `Geliş (${SADAKAT_AY} ay)`, sag: true }, { ad: 'Alışveriş (1 yıl)', sag: true }, 'Son geliş', 'Bir üst seviye']} />
            <Liste>
              {parca.map((x) => {
                const ust = [...seviyeler].reverse().find((s) => s.min > x.ziyaret)
                return (
                  <ListeSatir key={x.id} izgara={IZGARA} onClick={() => git(`/musteriler/${x.id}`)}>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{x.ad}</span>
                      <span className="tnum block text-[12.5px] text-soluk">{MUSTERI_TURU[x.tur]}{x.telefon && ` · ${telefonGoster(x.telefon)}`}</span>
                    </span>
                    <span>{x.seviye ? <Rozet ton={x.seviye.ton} nokta={false}>{x.seviye.ad}</Rozet> : <span className="text-silik">—</span>}</span>
                    <span className="tnum text-[13.5px] md:text-right">{x.ziyaret}<span className="text-soluk md:hidden"> geliş</span></span>
                    <span className="tnum text-[13.5px] md:text-right">{x.harcama ? tl(x.harcama) : <span className="text-silik">—</span>}</span>
                    <span className="text-[13px] text-yazi-2">{x.son ? tarih(x.son) : '—'}</span>
                    <span className="text-[13px] text-soluk">{ust ? `${ust.ad} için ${ust.min - x.ziyaret} geliş` : 'En üst seviye'}</span>
                  </ListeSatir>
                )
              })}
            </Liste>
            {dahaFazla}
          </>
        ) : (
          <Bos baslik="Müşteri yok" />
        )}
      </Kart>
    </>
  )
}

function Gelmeyenler({ liste }) {
  const { veri, firma, kullanici } = useOturum()
  const planli = useListe('aramalar', { esit: { konu: 'hatirlatma', sonuc: null }, sirala: null, limit: 5000 })
  const listede = new Set((planli.veri ?? []).map((a) => a.musteri_id))
  const sirali = [...liste].sort((a, b) => b.harcama - a.harcama || a.gun - b.gun)
  const [parca, dahaFazla] = useParca(sirali, 30)
  const mesaj = (x) => `Merhaba ${x.ad}, ben ${kullanici.ad.split(' ')[0]}, ${denEki(firma.ad)}. ${x.son ? `Son gelişiniz ${tarih(x.son)} tarihindeydi. ` : ''}Lastik ve hava basıncı kontrolü için uygun bir gün ayarlayalım mı?`
  const ekle = async (x) => {
    try {
      await veri.ekle('aramalar', { konu: 'hatirlatma', anahtar: `elle:${crypto.randomUUID()}`, musteri_id: x.id, ad: x.ad, telefon: x.telefon, aciklama: `${Math.round(x.gun / 30)} aydır gelmiyor; kontrol için aranacak.`, sonraki: gunISO(), yapan: kullanici.id })
      bildir(`${x.ad} aranacaklar listesine eklendi`, { eylem: <Bag to="/aranacaklar" className="font-medium underline underline-offset-4">Listeyi aç</Bag> })
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    }
  }
  return (
    <Kart govde="">
      {sirali.length ? (
        <>
          <ul className="divide-y divide-cizgi">
            {parca.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-5 gap-y-2.5 px-5 py-3.5">
                <Bag to={`/musteriler/${x.id}`} className="min-w-0 flex-1 basis-56 hover:underline hover:underline-offset-4">
                  <span className="block truncate font-medium">{x.ad}</span>
                  <span className="tnum block text-[12.5px] text-soluk">{MUSTERI_TURU[x.tur]}{x.telefon && ` · ${telefonGoster(x.telefon)}`}</span>
                </Bag>
                <span className="w-44 text-[13px] text-yazi-2">{x.son ? `Son geliş ${tarih(x.son)}` : 'Gelişi kayıtlı değil'}<span className="block text-[12.5px] text-soluk">{Math.round(x.gun / 30)} ay önce</span></span>
                <span className="flex gap-2">
                  {listede.has(x.id) ? <Rozet ton="cizgi">Arama listesinde</Rozet> : x.telefon && <Dugme boyut="kucuk" ikon="cagri" onClick={() => ekle(x)}>Aranacaklara ekle</Dugme>}
                  {x.telefon && <Dugme boyut="kucuk" as="a" href={waLink(x.telefon, mesaj(x))} target="_blank" rel="noopener noreferrer" ikon="whatsapp">Yaz</Dugme>}
                </span>
              </li>
            ))}
          </ul>
          {dahaFazla}
        </>
      ) : (
        <Bos baslik="Altı aydır gelmeyen müşteri yok" />
      )}
    </Kart>
  )
}

function Gorusmeler({ musteriler }) {
  const l = useListe('gorusmeler', { limit: 500, sec: '*, kisi:profiller!yapan(id,ad)' })
  const M = new Map(musteriler.map((x) => [x.id, x]))
  const [parca, dahaFazla] = useParca(l.veri ?? [], 30)
  return (
    <Kart govde="">
      {l.hata ? (
        <div className="p-5"><HataKutusu metin={l.hata} /></div>
      ) : l.yukleniyor ? (
        <Yukleniyor />
      ) : l.veri.length ? (
        <>
          <ul className="divide-y divide-cizgi">
            {parca.map((g) => (
              <li key={g.id}>
                <Bag to={`/musteriler/${g.musteri_id}`} className="flex flex-wrap items-baseline gap-x-5 gap-y-1 px-5 py-3.5 hover:bg-zemin">
                  <span className="w-24 shrink-0 text-[12.5px] text-soluk">{goreli(g.olusturma)}</span>
                  <span className="min-w-0 flex-1 basis-72">
                    <span className="block text-[13.5px]"><span className="font-medium">{M.get(g.musteri_id)?.ad ?? '—'}</span> <span className="text-soluk">· {GORUSME_TURU[g.tur]}</span></span>
                    <span className="mt-0.5 block text-[13.5px] text-yazi-2">{g.metin}</span>
                  </span>
                  <span className="text-[12.5px] text-soluk">{g.kisi?.ad}</span>
                </Bag>
              </li>
            ))}
          </ul>
          {dahaFazla}
        </>
      ) : (
        <Bos baslik="Görüşme notu yok" metin="Telefon, ziyaret ve yazışmaları buraya not edin; müşteri kartında da görünür." />
      )}
    </Kart>
  )
}

/** Görüşme notu; istenirse aranacaklara hatırlatma da ekler. ilk: { musteri } */
export function GorusmeFormu({ musteriler, ilk, kapat }) {
  const { veri, kullanici } = useOturum()
  const [ara, setAra] = useState('')
  const [m, setM] = useState(ilk.musteri ?? null)
  const [f, setF] = useState({ tur: 'telefon', metin: '', hatirlat: '' })
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const aranan = ara.trim().toLocaleLowerCase('tr')
  const bulunan = aranan.length >= 2 ? musteriler.filter((x) => `${x.ad} ${x.telefon ?? ''}`.toLocaleLowerCase('tr').includes(aranan.replace(/^0/, ''))).slice(0, 6) : []
  const gecerli = m && f.metin.trim().length >= 3
  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      await veri.ekle('gorusmeler', { musteri_id: m.id, tur: f.tur, metin: f.metin.trim(), yapan: kullanici.id })
      if (f.hatirlat) await veri.ekle('aramalar', { konu: 'hatirlatma', anahtar: `elle:${crypto.randomUUID()}`, musteri_id: m.id, ad: m.ad, telefon: m.telefon, aciklama: f.metin.trim().slice(0, 500), sonraki: f.hatirlat, yapan: kullanici.id })
      bildir(f.hatirlat ? `Kaydedildi; ${tarih(f.hatirlat)} günü aranacaklarda görünecek` : 'Görüşme kaydedildi')
      kapat()
    } catch (e) {
      setHata(hataMetni(e))
      setBekle(false)
    }
  }
  return (
    <Pencere acik kapat={kapat} baslik="Görüşme ekle" ust={ilk.musteri?.ad} alt={<><Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme></>}>
      <div className="space-y-5">
        {hata && <HataKutusu metin={hata} />}
        {!ilk.musteri &&
          (m ? (
            <p className="flex items-center justify-between gap-3 rounded-lg bg-yuzey-2 px-3.5 py-2.5 text-[13.5px]"><span><span className="font-medium">{m.ad}</span> <span className="tnum text-soluk">{telefonGoster(m.telefon)}</span></span><button type="button" className="text-[12.5px] text-soluk underline underline-offset-4 hover:text-yazi" onClick={() => setM(null)}>Değiştir</button></p>
          ) : (
            <div>
              <Alan etiket="Müşteri" zorunlu><input className="girdi" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ad ya da telefon yazın" autoComplete="off" /></Alan>
              {bulunan.length > 0 && (
                <ul className="mt-1.5 divide-y divide-cizgi rounded-lg border border-cizgi">
                  {bulunan.map((x) => <li key={x.id}><button type="button" onClick={() => setM(x)} className="flex w-full justify-between gap-3 px-3.5 py-2.5 text-left text-[13.5px] hover:bg-zemin"><span>{x.ad}</span><span className="tnum text-soluk">{telefonGoster(x.telefon)}</span></button></li>)}
                </ul>
              )}
              {aranan.length >= 2 && !bulunan.length && <p className="mt-1.5 text-[12.5px] text-soluk">Bu adla müşteri yok.</p>}
            </div>
          ))}
        <Secenek etiket="Nasıl görüşüldü" secenekler={Object.entries(GORUSME_TURU)} deger={f.tur} onSec={(tur) => setF((x) => ({ ...x, tur }))} />
        <Alan etiket="Not" zorunlu><textarea className="girdi" rows={4} maxLength={1000} value={f.metin} onChange={(e) => setF((x) => ({ ...x, metin: e.target.value }))} placeholder="Ne konuşuldu, ne istendi?" /></Alan>
        <Alan etiket="Yeniden ara" ipucu="Tarih yazarsanız o gün Aranacaklar listesinde görünür." className="sm:w-56"><input type="date" className="girdi" min={gunEkle(gunISO(), 0)} value={f.hatirlat} onChange={(e) => setF((x) => ({ ...x, hatirlat: e.target.value }))} /></Alan>
      </div>
    </Pencere>
  )
}

function SeviyeAyari({ kapat }) {
  const { ayar, kaydet } = useFirmaAyar()
  const { liste } = useSadakat()
  const [f, setF] = useState(() => Object.fromEntries(liste.map((s) => [s.id, { min: String(s.min), indirim: String(s.indirim).replace('.', ','), avantaj: s.avantaj }])))
  const [bekle, setBekle] = useState(false)
  const d = (id, k) => (e) => setF((x) => ({ ...x, [id]: { ...x[id], [k]: e.target.value } }))
  const n = Object.fromEntries(Object.entries(f).map(([id, x]) => [id, { min: sayiOku(x.min), indirim: sayiOku(x.indirim) ?? 0, avantaj: x.avantaj.trim() }]))
  const sirali = n.altin.min > n.gumus.min && n.gumus.min > n.bronz.min && n.bronz.min >= 1
  const gecerli = sirali && Object.values(n).every((x) => Number.isInteger(x.min) && x.indirim >= 0 && x.indirim <= 50)
  const tikla = async () => {
    setBekle(true)
    try {
      await kaydet({ sadakat: { ...ayar.sadakat, ...n } })
      bildir('Sadakat seviyeleri kaydedildi')
      kapat()
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
      setBekle(false)
    }
  }
  return (
    <Pencere acik kapat={kapat} baslik="Sadakat seviyeleri" alt={<><Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" disabled={!gecerli || bekle} onClick={tikla}>Kaydet</Dugme></>}>
      <div className="space-y-6">
        <p className="text-[13.5px] text-yazi-2">Müşterinin son {SADAKAT_AY} ayda geldiği farklı günler sayılır; seviyesi kendiliğinden değişir. İndirim satış ve teklif ekranında önerilir, çalışan onaylamadan uygulanmaz.</p>
        {liste.map((s) => (
          <fieldset key={s.id} className="space-y-3 border-t border-cizgi pt-5">
            <legend className="sr-only">{s.ad}</legend>
            <Rozet ton={s.ton} nokta={false}>{s.ad}</Rozet>
            <div className="grid grid-cols-2 gap-3">
              <Alan etiket="En az geliş"><input className="girdi tnum" inputMode="numeric" value={f[s.id].min} onChange={d(s.id, 'min')} /></Alan>
              <Alan etiket="Ürün indirimi (%)"><input className="girdi tnum" inputMode="decimal" value={f[s.id].indirim} onChange={d(s.id, 'indirim')} /></Alan>
            </div>
            <Alan etiket="Avantaj"><input className="girdi" maxLength={160} value={f[s.id].avantaj} onChange={d(s.id, 'avantaj')} placeholder="Ör. Ücretsiz balans kontrolü" /></Alan>
          </fieldset>
        ))}
        {!sirali && <p className="text-[13px] text-kotu">Altın için gereken geliş Gümüşten, Gümüş için gereken Bronzdan fazla olmalı.</p>}
      </div>
    </Pencere>
  )
}
