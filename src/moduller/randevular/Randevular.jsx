import { useEffect, useState } from 'react'
import { useOturum, useListe, useKayit } from '../../lib/oturum'
import { Bag, git, useRota } from '../../lib/rota'
import { goreli, gunEkle, gunISO, gunUzun, hataMetni, isoGun, tarihKisa, tarihSaat, telefonGoster, telLink, waLink } from '../../lib/bicim'
import { useFirmaAyar, dilimeIndir, dilimler, gecmisMi, gunSaatleri } from '../../lib/firma-ayar'
import { Alan, Bilgiler, Bos, Cipler, Dugme, HataKutusu, Kart, Pencere, Rozet, SayfaBaslik, Secenek, Yukleniyor, bildir } from '../../ui/parcalar'
import { Liste, ListeBaslik, ListeSatir } from '../../ui/Liste'
import Ikon from '../../ui/Ikon'
import { AracMusteriAlanlari, musteriAracHazirla, useAracMusteri } from '../musteriler/musteri-yardim'
import { DURUMLAR, ISLEMLER, KAYNAKLAR, YER_TUTAR, islemMetni, onayMesaji } from './randevu-kurallar'
import { teklifAdresi } from '../teklifler/teklif-hesap'
import { useSubeler } from '../../lib/sube'
import { erisir } from '../index'

const SEC = '*, musteri:musteriler(id,ad,telefon)'
const KISA = { 1: 'Pzt', 2: 'Sal', 3: 'Çar', 4: 'Per', 5: 'Cum', 6: 'Cmt', 7: 'Paz' }
const IZGARA = 'md:grid-cols-[8rem_minmax(0,1.1fr)_minmax(0,1.4fr)_7rem_8rem]'
const ILGILI_YOL = { lastik_oteli: '/lastik-oteli', talepler: '/talepler', teklifler: '/teklifler', aku_testleri: '/aku', siparisler: '/siparisler' }

/** Adresteki ?yeni=1&ad=…&tel=…&plaka=…&islem=a,b&ilgili=tablo:id:kod */
function adrestenTaslak(s) {
  const [tablo, id, kod] = (s.get('ilgili') ?? '').split(':')
  return {
    ad: s.get('ad') ?? '',
    telefon: s.get('tel') ?? '',
    plaka: s.get('plaka') ?? '',
    islemler: (s.get('islem') ?? '').split(',').filter((x) => ISLEMLER[x]),
    ilgili: tablo && id ? { tablo, id, kod: kod || null } : null,
    not: s.get('not') ?? '',
  }
}

const dolulukSay = (liste, tarih, saat, ayar, haric) =>
  liste.filter((r) => r.id !== haric && r.tarih === tarih && YER_TUTAR.includes(r.durum) && dilimeIndir(ayar, tarih, r.saat) === saat).length

export default function Randevular() {
  const { sorgu } = useRota()
  const bugun = gunISO()
  const [gun, setGun] = useState(sorgu.get('gun') || bugun)
  const [gorunum, setGorunum] = useState(sorgu.get('f') || 'gun')
  const [taslak, setTaslak] = useState(() => (sorgu.get('yeni') === '1' ? adrestenTaslak(sorgu) : null))
  const acikId = sorgu.get('ac')
  const { ayar, yukleniyor: ayarYukleniyor } = useFirmaAyar()
  const s = useSubeler()
  const subeler = s.subeler.filter((x) => x.randevu)
  const [secilen, setSube] = useState(null)
  const sube = !s.coklu ? null : secilen ?? (s.benim?.randevu ? s.benim.id : 'hepsi')
  const l = useListe('randevular', { sec: SEC, aralik: { alan: 'tarih', bas: gunEkle(bugun, -60), bit: gunEkle(bugun, 180) }, sirala: ['tarih', true], limit: 5000 })
  const hepsi = l.veri ?? []
  const liste = !sube || sube === 'hepsi' ? hepsi : hepsi.filter((r) => r.sube_id === sube)
  const kapasite = ayar.randevu.kapasite * (sube === 'hepsi' ? subeler.length : 1)
  const subeAdi = s.coklu && sube === 'hepsi' ? s.ad : null
  const sirali = (a) => [...a].sort((x, y) => (x.tarih + x.saat < y.tarih + y.saat ? -1 : 1))

  const FILTRE = {
    onay: (r) => r.durum === 'yeni',
    yaklasan: (r) => r.tarih >= bugun && ['yeni', 'onaylandi'].includes(r.durum),
    gecmis: (r) => r.tarih < bugun,
    iptal: (r) => ['iptal', 'gelmedi'].includes(r.durum),
  }
  const cipler = [
    { id: 'gun', ad: 'Gün' },
    { id: 'onay', ad: 'Onay bekleyen', sayi: liste.filter(FILTRE.onay).length },
    { id: 'yaklasan', ad: 'Yaklaşan', sayi: liste.filter(FILTRE.yaklasan).length },
    { id: 'gecmis', ad: 'Geçmiş' },
    { id: 'iptal', ad: 'İptal ve gelmeyen' },
  ]
  const bugunku = liste.filter((r) => r.tarih === bugun && YER_TUTAR.includes(r.durum))
  const onayBekleyen = liste.filter(FILTRE.onay).length
  const kapatYeni = () => {
    setTaslak(null)
    if (sorgu.get('yeni')) git(`/randevular?gun=${gun}`, { degistir: true })
  }
  const ac = (r) => git(`/randevular?ac=${r.id}&gun=${r.tarih}`)

  return (
    <>
      <SayfaBaslik
        baslik="Randevular"
        alt={l.veri ? `Bugün ${bugunku.length} randevu${onayBekleyen ? ` · ${onayBekleyen} talep onay bekliyor` : ''}` : null}
        sag={<Dugme tur="ana" ikon="arti" onClick={() => setTaslak({ tarih: gorunum === 'gun' ? gun : bugun, sube_id: sube })}>Randevu ver</Dugme>}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Cipler secenekler={cipler} deger={gorunum} onSec={setGorunum} etiket="Görünüm" />
        {sube && (
          <select className="girdi h-9 w-auto text-[13.5px]" value={sube} onChange={(e) => setSube(e.target.value)} aria-label="Şube">
            <option value="hepsi">Bütün şubeler</option>
            {subeler.map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}
          </select>
        )}
      </div>

      {l.hata ? (
        <HataKutusu metin={l.hata} />
      ) : l.yukleniyor || ayarYukleniyor ? (
        <Kart govde=""><Yukleniyor /></Kart>
      ) : gorunum === 'gun' ? (
        <GunGorunumu gun={gun} setGun={setGun} ayar={ayar} liste={liste} kapasite={kapasite} subeAdi={subeAdi} ac={ac} yeni={(saat) => setTaslak({ tarih: gun, saat, sube_id: sube })} onayBekleyen={onayBekleyen} onayGoster={() => setGorunum('onay')} />
      ) : (
        <Kart govde="">
          {(() => {
            const g = sirali(liste.filter(FILTRE[gorunum]))
            if (gorunum === 'gecmis' || gorunum === 'iptal') g.reverse()
            return g.length ? (
              <>
                <ListeBaslik izgara={IZGARA} sutunlar={['Zaman', 'Kişi', 'İşlem', 'Kaynak', 'Durum']} />
                <Liste>
                  {g.map((r) => (
                    <ListeSatir key={r.id} izgara={IZGARA} secili={r.id === acikId} onClick={() => ac(r)}>
                      <span className="text-[13px]">
                        <span className="tnum font-medium">{r.saat}</span> <span className="text-soluk">· {tarihKisa(r.tarih)} {KISA[isoGun(r.tarih)]}</span>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{r.ad}</span>
                        <span className="tnum block text-[12.5px] text-soluk">{telefonGoster(r.telefon)}{r.plaka && <span className="tnum"> · {r.plaka}</span>}</span>
                      </span>
                      <span className="min-w-0 truncate text-[13px] text-yazi-2">{islemMetni(r.islemler)}{subeAdi && <span className="text-soluk"> · {subeAdi(r.sube_id)}</span>}</span>
                      <span className="hidden text-[13px] text-yazi-2 md:block">{KAYNAKLAR[r.kaynak]}</span>
                      <span><Rozet ton={DURUMLAR[r.durum].ton}>{DURUMLAR[r.durum].ad}</Rozet></span>
                    </ListeSatir>
                  ))}
                </Liste>
              </>
            ) : (
              <Bos baslik={gorunum === 'onay' ? 'Onay bekleyen talep yok' : 'Bu görünümde randevu yok'} metin={gorunum === 'onay' ? 'Web sitesinden gelen randevu talepleri burada onaylanır.' : null} />
            )
          })()}
        </Kart>
      )}

      <RandevuPenceresi id={acikId} kapat={() => git(`/randevular?gun=${gun}`)} ayar={ayar} liste={hepsi} />
      {taslak && <YeniRandevu ilk={taslak} kapat={kapatYeni} ayar={ayar} liste={hepsi} />}
    </>
  )
}

function GunGorunumu({ gun, setGun, ayar, liste, kapasite, subeAdi, ac, yeni, onayBekleyen, onayGoster }) {
  const bugun = gunISO()
  const pzt = gunEkle(gun, 1 - isoGun(gun))
  const hafta = Array.from({ length: 7 }, (_, i) => gunEkle(pzt, i))
  const g = gunSaatleri(ayar, gun)
  const d = dilimler(ayar, gun)
  const gunun = liste.filter((r) => r.tarih === gun).sort((a, b) => (a.saat < b.saat ? -1 : 1))
  const grup = new Map(d.map((s) => [s, []]))
  const disarida = []
  for (const r of gunun) (grup.get(dilimeIndir(ayar, gun, r.saat)) ?? disarida).push(r)
  const sayi = gunun.filter((r) => YER_TUTAR.includes(r.durum)).length

  return (
    <div className="space-y-4">
      {onayBekleyen > 0 && (
        <button type="button" onClick={onayGoster} className="flex w-full items-center gap-3 rounded-xl border border-yazi bg-yuzey px-4 py-3 text-left text-[13.5px] hover:bg-zemin">
          <span className="size-2 shrink-0 rounded-full bg-yazi" aria-hidden="true" />
          <span className="flex-1"><span className="font-medium">{onayBekleyen} randevu talebi</span> web sitesinden geldi, onay bekliyor.</span>
          <span className="text-soluk">Göster →</span>
        </button>
      )}

      <div className="flex items-stretch gap-1.5 sm:gap-2">
        <button type="button" onClick={() => setGun(gunEkle(gun, -7))} aria-label="Önceki hafta" className="grid w-8 shrink-0 place-items-center rounded-lg border border-cizgi-2 bg-yuzey text-soluk hover:border-yazi hover:text-yazi sm:w-10">
          <Ikon ad="sol" />
        </button>
        <div className="grid min-w-0 flex-1 grid-cols-7 gap-1 sm:gap-1.5" role="group" aria-label="Hafta">
          {hafta.map((t) => {
            const n = liste.filter((r) => r.tarih === t && YER_TUTAR.includes(r.durum)).length
            const acik = gunSaatleri(ayar, t).acik
            const on = t === gun
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                aria-label={`${gunUzun(t)}: ${acik ? `${n} randevu` : 'kapalı'}`}
                onClick={() => setGun(t)}
                className={`flex min-w-0 flex-col items-center rounded-lg border px-1 py-2 transition-colors ${on ? 'border-yazi bg-yazi text-white' : 'border-cizgi-2 bg-yuzey hover:border-yazi'} ${!acik && !on ? 'text-silik' : ''}`}
              >
                <span className={`text-[11.5px] ${on ? 'text-white/70' : 'text-soluk'}`}>{KISA[isoGun(t)]}</span>
                <span className={`tnum font-display text-[17px] font-medium leading-tight ${t === bugun && !on ? 'underline decoration-2 underline-offset-4' : ''}`}>{+t.slice(8)}</span>
                <span className={`tnum text-[11px] ${on ? 'text-white/80' : 'text-soluk'}`}>{acik ? (
                    <>
                      {n}
                      <span className="max-sm:hidden"> randevu</span>
                    </>
                  ) : (
                    <>
                      <span className="sm:hidden">—</span>
                      <span className="max-sm:hidden">Kapalı</span>
                    </>
                  )}</span>
              </button>
            )
          })}
        </div>
        <button type="button" onClick={() => setGun(gunEkle(gun, 7))} aria-label="Sonraki hafta" className="grid w-8 shrink-0 place-items-center rounded-lg border border-cizgi-2 bg-yuzey text-soluk hover:border-yazi hover:text-yazi sm:w-10">
          <Ikon ad="sag" />
        </button>
      </div>

      <Kart
        baslik={`${gunUzun(gun)}${g.ozel ? ` · ${g.ozel.ad}` : ''}`}
        sag={
          <span className="flex items-center gap-3">
            <span className="tnum text-[12.5px] text-soluk">{g.acik ? `${g.acilis}–${g.kapanis} · ${sayi} randevu` : 'Kapalı'}</span>
            {gun !== bugun && <Dugme boyut="kucuk" tur="sade" onClick={() => setGun(bugun)}>Bugün</Dugme>}
          </span>
        }
        govde=""
      >
        {!d.length && !gunun.length ? (
          <Bos baslik="Bu gün kapalı" metin={g.ozel ? g.ozel.ad : 'Çalışma saatleri Web sitesi bölümünden değiştirilir.'} />
        ) : (
          <ul className="divide-y divide-cizgi">
            {d.map((s) => {
              const rs = grup.get(s)
              const dolu = rs.filter((r) => YER_TUTAR.includes(r.durum)).length
              const gecmis = gecmisMi(gun, s)
              return (
                <li key={s} className={`group grid grid-cols-[3.25rem_minmax(0,1fr)] gap-3 px-4 py-2 sm:grid-cols-[4rem_minmax(0,1fr)] sm:px-5 ${gecmis ? 'bg-zemin/60' : ''}`}>
                  <span className={`tnum pt-2 text-[13px] ${gecmis ? 'text-silik' : ''}`}>{s}</span>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    {rs.map((r) => <RandevuKarti key={r.id} r={r} sube={subeAdi?.(r.sube_id)} onClick={() => ac(r)} />)}
                    {!gecmis && dolu < kapasite && (
                      // Boş saat sessiz durur; üzerine gelince (dokunmatikte her zaman soluk) "Randevu ver" görünür
                      <button
                        type="button"
                        onClick={() => yeni(s)}
                        aria-label={`${s} için randevu ver`}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12.5px] text-transparent transition-colors hover:bg-zemin hover:text-yazi focus-visible:text-soluk group-hover:text-soluk [@media(hover:none)]:text-silik ${rs.length ? '' : 'flex-1'}`}
                      >
                        <Ikon ad="arti" className="size-3.5" />
                        {!rs.length && <span>Randevu ver</span>}
                      </button>
                    )}
                    {dolu > 0 && <span className={`tnum ml-auto pl-2 text-[11.5px] ${dolu > kapasite ? 'font-medium text-kotu' : 'text-silik'}`} title="Dolu / kapasite">{dolu}/{kapasite}</span>}
                  </div>
                </li>
              )
            })}
            {disarida.length > 0 && (
              <li className="px-5 py-3">
                <p className="mb-2 text-[12.5px] text-soluk">Çalışma saatleri dışında</p>
                <div className="flex flex-wrap gap-2">{disarida.map((r) => <RandevuKarti key={r.id} r={r} sube={subeAdi?.(r.sube_id)} onClick={() => ac(r)} saatGoster />)}</div>
              </li>
            )}
          </ul>
        )}
      </Kart>
    </div>
  )
}

function RandevuKarti({ r, sube, onClick, saatGoster }) {
  const soluk = ['iptal', 'gelmedi'].includes(r.durum)
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-w-0 max-w-full items-center gap-2.5 rounded-lg border px-3 py-1.5 text-left transition-colors hover:border-yazi sm:w-[17rem] ${r.durum === 'yeni' ? 'border-yazi bg-yuzey' : 'border-cizgi bg-yuzey-2'} ${soluk ? 'opacity-60' : ''}`}
    >
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[13px] font-medium ${r.durum === 'iptal' ? 'line-through' : ''}`}>
          {saatGoster && <span className="tnum">{r.saat} · </span>}
          {r.plaka ? <span className="tnum">{r.plaka}</span> : r.ad}
          {r.plaka && <span className="font-normal text-soluk"> · {r.ad}</span>}
        </span>
        <span className="block truncate text-[12px] text-soluk">{sube && `${sube} · `}{islemMetni(r.islemler)}</span>
      </span>
      {r.durum !== 'onaylandi' && <Rozet ton={DURUMLAR[r.durum].ton}>{DURUMLAR[r.durum].ad}</Rozet>}
    </button>
  )
}

/** Gün içindeki saatler; doluluk ve geçmiş saatler gösterilir */
function SaatSecici({ ayar, tarih, saat, onSec, liste, haric }) {
  const d = dilimler(ayar, tarih)
  const g = gunSaatleri(ayar, tarih)
  if (!d.length) return <p className="rounded-lg bg-yuzey-2 px-3 py-2.5 text-[13px] text-soluk">{g.ozel ? `${g.ozel.ad}: kapalı.` : 'Bu gün kapalı.'} Başka bir gün seçin.</p>
  const k = ayar.randevu.kapasite
  return (
    <fieldset>
      <legend className="mb-1.5 block text-[12.5px] font-medium text-yazi-2">Saat <span className="text-soluk">*</span></legend>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
        {d.map((s) => {
          const n = dolulukSay(liste, tarih, s, ayar, haric)
          const gecmis = gecmisMi(tarih, s) && s !== saat
          const on = s === saat
          return (
            <button
              key={s}
              type="button"
              disabled={gecmis}
              aria-pressed={on}
              onClick={() => onSec(s)}
              className={`flex flex-col items-center rounded-lg border py-1.5 transition-colors disabled:opacity-35 ${on ? 'border-yazi bg-yazi text-white' : n >= k ? 'border-cizgi bg-yuzey-2 text-soluk hover:border-yazi' : 'border-cizgi-2 bg-yuzey hover:border-yazi'}`}
            >
              <span className="tnum text-[13.5px]">{s}</span>
              <span className={`tnum text-[10.5px] ${on ? 'text-white/75' : 'text-soluk'}`}>{n >= k ? 'dolu' : `${n}/${k}`}</span>
            </button>
          )
        })}
      </div>
      {saat && dolulukSay(liste, tarih, saat, ayar, haric) >= k && (
        <p className="mt-2 text-[12.5px] text-uyari">Bu saatte zaten {dolulukSay(liste, tarih, saat, ayar, haric)} randevu var (kapasite {k}). Yine de kaydedebilirsiniz.</p>
      )}
    </fieldset>
  )
}

function IslemSecici({ deger, onDegis }) {
  return (
    <fieldset>
      <legend className="mb-1.5 block text-[12.5px] font-medium text-yazi-2">İşlem <span className="text-soluk">*</span></legend>
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(ISLEMLER).map(([k, ad]) => {
          const on = deger.includes(k)
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => onDegis(on ? deger.filter((x) => x !== k) : [...deger, k])} className={`h-9 rounded-lg border px-3 text-[13.5px] transition-colors ${on ? 'border-yazi bg-yazi font-medium text-white' : 'border-cizgi-2 bg-yuzey text-yazi-2 hover:border-yazi'}`}>
              {ad}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function YeniRandevu({ ilk, kapat, ayar, liste }) {
  const { veri, firma, kullanici } = useOturum()
  const am = useAracMusteri({ plaka: ilk.plaka, ad: ilk.ad, telefon: ilk.telefon }, { plakaZorunlu: false, telefonZorunlu: true })
  const bugun = gunISO()
  const sb = useSubeler()
  const subeler = sb.subeler.filter((x) => x.randevu)
  const [f, setF] = useState({ sube_id: ilk.sube_id && ilk.sube_id !== 'hepsi' ? ilk.sube_id : null, kaynak: 'telefon', tarih: ilk.tarih ?? bugun, saat: ilk.saat ?? '', islemler: ilk.islemler ?? [], not: ilk.not ?? '' })
  const [hata, setHata] = useState(null)
  const [bekle, setBekle] = useState(false)
  const d = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }))
  const saatGecerli = dilimler(ayar, f.tarih).includes(f.saat)
  const sube_id = f.sube_id ?? (sb.benim?.randevu ? sb.benim.id : subeler.length === 1 ? subeler[0].id : null)
  const gecerli = am.gecerli && f.islemler.length && saatGecerli && (!sb.coklu || sube_id)
  const subeninListesi = sb.coklu ? liste.filter((r) => r.sube_id === sube_id) : liste

  const kaydet = async () => {
    setBekle(true)
    setHata(null)
    try {
      const { musteri_id, arac_id } = await musteriAracHazirla(veri, am.deger)
      const k = await veri.ekle('randevular', {
        kaynak: f.kaynak, tarih: f.tarih, saat: f.saat, islemler: f.islemler, ad: am.deger.ad, telefon: am.deger.telefon, plaka: am.deger.plaka,
        musteri_id, arac_id, ilgili: ilk.ilgili ?? null, ic_not: f.not.trim() || null, durum: 'onaylandi', atanan: kullanici.id, ...(sube_id ? { sube_id } : {}),
      })
      bildir(`${tarihKisa(k.tarih)} ${k.saat} randevusu verildi`, {
        eylem: <a href={waLink(k.telefon, onayMesaji(k, firma, kullanici.ad, subeler.find((x) => x.id === k.sube_id)))} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">Onayı WhatsApp’tan gönder</a>,
      })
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
      genis
      baslik="Randevu ver"
      ust={ilk.ilgili?.kod ? `${ilk.ilgili.kod} için` : null}
      alt={
        <>
          <Dugme tur="sade" onClick={kapat}>Vazgeç</Dugme>
          <Dugme tur="ana" disabled={!gecerli || bekle} onClick={kaydet}>Kaydet</Dugme>
        </>
      }
    >
      <div className="space-y-6">
        {hata && <HataKutusu metin={hata} />}
        <Secenek etiket="Nereden geldi" secenekler={[['telefon', 'Telefon'], ['whatsapp', 'WhatsApp'], ['tezgah', 'Tezgâh']]} deger={f.kaynak} onSec={d('kaynak')} />
        {sb.coklu && <Secenek etiket="Şube" secenekler={subeler.map((x) => [x.id, x.ad])} deger={sube_id} onSec={(v) => setF((x) => ({ ...x, sube_id: v, saat: '' }))} />}
        <AracMusteriAlanlari am={am} />
        <IslemSecici deger={f.islemler} onDegis={d('islemler')} />
        <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
          <Alan etiket="Gün" zorunlu ipucu={gunUzun(f.tarih)}>
            <input type="date" className="girdi" min={bugun} value={f.tarih} onChange={(e) => setF((x) => ({ ...x, tarih: e.target.value || bugun, saat: '' }))} />
          </Alan>
          <SaatSecici ayar={ayar} tarih={f.tarih} saat={f.saat} onSec={d('saat')} liste={subeninListesi} />
        </div>
        <Alan etiket="Not" ipucu="Yalnız çalışanlar görür.">
          <textarea className="girdi" rows={2} value={f.not} onChange={d('not')} />
        </Alan>
      </div>
    </Pencere>
  )
}

function RandevuPenceresi({ id, kapat, ayar, liste }) {
  const { veri, firma, kullanici } = useOturum()
  const { veri: r, hata } = useKayit('randevular', id, SEC)
  const [f, setF] = useState(null)
  const [saatDegistir, setSaatDegistir] = useState(false)
  const sb = useSubeler()
  const sube = r?.sube_id ? sb.subeler.find((x) => x.id === r.sube_id) : null
  const mesaj = (k) => onayMesaji(k, firma, kullanici.ad, sb.coklu ? sube : null)
  const [bekle, setBekle] = useState(false)
  useEffect(() => {
    if (r) {
      setF({ durum: r.durum, tarih: r.tarih, saat: r.saat, ic_not: r.ic_not ?? '' })
      setSaatDegistir(false)
    }
  }, [r])

  const degisti = r && f && (f.durum !== r.durum || f.tarih !== r.tarih || f.saat !== r.saat || f.ic_not !== (r.ic_not ?? ''))
  const yeniDurum = f && { ...r, ...f }

  const guncelle = async (alanlar, metin) => {
    setBekle(true)
    try {
      const k = await veri.guncelle('randevular', r.id, { ...alanlar, ...(r.atanan ? {} : { atanan: kullanici.id }) }, SEC)
      const onaylandi = alanlar.durum === 'onaylandi' && r.durum !== 'onaylandi'
      const saatDegisti = alanlar.saat && (alanlar.saat !== r.saat || alanlar.tarih !== r.tarih)
      bildir(metin ?? 'Randevu güncellendi', {
        eylem: (onaylandi || (saatDegisti && k.durum === 'onaylandi')) && (
          <a href={waLink(k.telefon, mesaj(k))} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">Onayı WhatsApp’tan gönder</a>
        ),
      })
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    } finally {
      setBekle(false)
    }
  }
  const musteriOlustur = async () => {
    setBekle(true)
    try {
      const { musteri_id, arac_id } = await musteriAracHazirla(veri, { plaka: r.plaka, ad: r.ad, telefon: r.telefon })
      await veri.guncelle('randevular', r.id, { musteri_id, arac_id })
      bildir('Müşteri kartı hazır', { eylem: <Bag to={`/musteriler/${musteri_id}`} className="font-medium underline underline-offset-4">Aç</Bag> })
    } catch (e) {
      bildir(hataMetni(e), { ton: 'kotu' })
    } finally {
      setBekle(false)
    }
  }

  const teklifGorur = erisir('teklifler', kullanici.rol)
  const ilgiliYol = r?.ilgili && ILGILI_YOL[r.ilgili.tablo]

  return (
    <Pencere
      acik={!!id}
      kapat={kapat}
      genis
      baslik={r ? `${r.ad} · ${tarihKisa(r.tarih)} ${r.saat}` : 'Randevu'}
      ust={r && `${r.kod} · ${KAYNAKLAR[r.kaynak]} · ${tarihSaat(r.olusturma)}`}
      alt={
        r && f && (
          <>
            {teklifGorur && (
              <Dugme as={Bag} to={teklifAdresi({ ad: r.ad, telefon: r.telefon, plaka: r.plaka })} ikon="belge" className="mr-auto">Teklif hazırla</Dugme>
            )}
            <Dugme tur="ana" disabled={!degisti || bekle || (saatDegistir && !dilimler(ayar, f.tarih).includes(f.saat))} onClick={() => guncelle({ durum: f.durum, tarih: f.tarih, saat: f.saat, ic_not: f.ic_not.trim() || null })}>
              Kaydet
            </Dugme>
          </>
        )
      }
    >
      {hata && <HataKutusu metin={hata} />}
      {r && f && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            <Dugme as="a" href={telLink(r.telefon)} ikon="telefon"><span>Ara · <span className="tnum">{telefonGoster(r.telefon)}</span></span></Dugme>
            <Dugme as="a" href={waLink(r.telefon, mesaj(yeniDurum))} target="_blank" rel="noopener noreferrer" ikon="whatsapp">
              {yeniDurum.durum === 'onaylandi' ? 'Onayı gönder' : yeniDurum.durum === 'yeni' ? 'Talebi aldık yaz' : 'WhatsApp'}
            </Dugme>
            {r.durum === 'yeni' && (
              <Dugme disabled={bekle} onClick={() => guncelle({ ulasilamadi: (r.ulasilamadi ?? 0) + 1 }, 'Ulaşılamadı olarak not edildi')}>
                Ulaşılamadı{r.ulasilamadi ? ` (${r.ulasilamadi})` : ''}
              </Dugme>
            )}
          </div>

          {r.durum === 'yeni' && (
            <p className="rounded-lg border border-yazi px-3.5 py-2.5 text-[13.5px]">
              Web sitesinden gelen talep. Müşteriyi arayıp saati teyit edin, sonra <span className="font-medium">Onaylandı</span> seçip kaydedin.
              {r.ulasilamadi > 0 && <span className="text-soluk"> {r.ulasilamadi} kez ulaşılamadı.</span>}
            </p>
          )}

          <Bilgiler
            satirlar={[
              ...(sb.coklu ? [['Şube', sube?.ad]] : []),
              ['İşlem', islemMetni(r.islemler)],
              ['Plaka', r.plaka ? <span className="tnum">{r.plaka}</span> : null],
              ['Müşteri notu', r.musteri_notu],
              ['Bağlı kayıt', ilgiliYol ? <Bag to={`${ilgiliYol}?ac=${r.ilgili.id}`} className="underline underline-offset-4">{r.ilgili.kod ?? 'Aç'}</Bag> : undefined],
              ['Müşteri kartı', r.musteri_id ? <Bag to={`/musteriler/${r.musteri_id}`} className="underline underline-offset-4">Kartı aç</Bag> : <button type="button" onClick={musteriOlustur} disabled={bekle} className="underline underline-offset-4">Müşteri kaydı oluştur</button>],
              ['Son güncelleme', r.guncelleme !== r.olusturma ? goreli(r.guncelleme) : undefined],
            ]}
          />

          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[13.5px] font-semibold">Gün ve saat</p>
              {!saatDegistir && <Dugme boyut="kucuk" ikon="takvim" onClick={() => setSaatDegistir(true)}>Değiştir</Dugme>}
            </div>
            {saatDegistir ? (
              <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
                <Alan etiket="Gün" ipucu={gunUzun(f.tarih)}>
                  <input type="date" className="girdi" value={f.tarih} onChange={(e) => setF((x) => ({ ...x, tarih: e.target.value || r.tarih, saat: '' }))} />
                </Alan>
                <SaatSecici ayar={ayar} tarih={f.tarih} saat={f.saat} onSec={(s) => setF((x) => ({ ...x, saat: s }))} liste={sb.coklu ? liste.filter((x) => x.sube_id === r.sube_id) : liste} haric={r.id} />
              </div>
            ) : (
              <p className="text-[14px]"><span className="font-medium">{gunUzun(f.tarih)}</span> · <span className="tnum">{f.saat}</span></p>
            )}
          </div>

          <Secenek etiket="Durum" secenekler={Object.entries(DURUMLAR).map(([k, x]) => [k, x.ad])} deger={f.durum} onSec={(v) => setF((x) => ({ ...x, durum: v }))} />
          <Alan etiket="Not" ipucu="Yalnız çalışanlar görür.">
            <textarea className="girdi" rows={2} value={f.ic_not} onChange={(e) => setF((x) => ({ ...x, ic_not: e.target.value }))} />
          </Alan>
        </div>
      )}
    </Pencere>
  )
}
