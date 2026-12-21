import { useOturum, useListe } from '../../lib/oturum'
import { Bag } from '../../lib/rota'
import { gunEkle, gunISO, gunFarki, goreli, para, simdiSaat, tarihKisa, volt } from '../../lib/bicim'
import { Kart, Rozet, SayfaBaslik, Yukleniyor, Bos } from '../../ui/parcalar'
import CubukGrafik from '../../ui/Grafik'
import Ikon from '../../ui/Ikon'
import { talepOzet, KONULAR } from '../talepler/talep-kurallar'
import { DURUMLAR as RANDEVU_DURUM, YER_TUTAR, islemMetni } from '../randevular/randevu-kurallar'
import { KONULAR as ARAMA_KONU, useAranacaklar } from '../aranacaklar/aranacak-kurallar'
import { ozet as teklifOzet } from '../teklifler/teklif-hesap'
import { acikMi } from '../index'
import { useIslev } from '../../lib/oturum'
import { useSubeler } from '../../lib/sube'
import { azaldiMi, useStok } from '../stok/stok-veri'
import { Dagilim } from '../satis/Satislar'
import { topla } from '../satis/satis-hesap'
import { urunAdi } from '../stok/urun-kurallar'
import { ACIK_DURUM, SERVIS_DURUM } from '../servis/servis-kurallar'
import { gecikti } from '../siparisler/siparis-kurallar'
import { tl } from '../../lib/tutar'

function Kutu({ etiket, deger, alt, to }) {
  return (
    <Bag to={to} className="group block rounded-xl border border-cizgi bg-yuzey p-4 transition-colors hover:border-yazi">
      <span className="flex items-center justify-between text-[12.5px] text-soluk">
        {etiket}
        <Ikon ad="sag" className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
      <span className="tnum mt-2 block font-display text-[28px] font-medium leading-none tracking-[-0.03em]">{deger}</span>
      {alt && <span className="mt-2 block truncate text-[12.5px] text-soluk">{alt}</span>}
    </Bag>
  )
}

function Satir({ to, sol, sag, alt }) {
  return (
    <li>
      <Bag to={to} className="flex items-center gap-3 px-5 py-3 hover:bg-zemin">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px]">{sol}</span>
          {alt && <span className="block truncate text-[12.5px] text-soluk">{alt}</span>}
        </span>
        <span className="shrink-0 text-[12.5px] text-soluk">{sag}</span>
      </Bag>
    </li>
  )
}

// Kutuların önceliği; en çok sekizi gösterilir, kalanların kendi kartı ve menüsü var
const SIRA = ['sa', 'r', 't', 'ys', 'sv', 'k', 's', 'a', 'c', 'st', 'b', 'g', 'o']

const TumuBag = ({ to }) => <Bag to={to} className="text-[12.5px] text-soluk hover:text-yazi">Tümü →</Bag>

export default function Panel() {
  const { kullanici, firma } = useOturum()
  const bugun = gunISO()
  const gor = (id) => acikMi(firma, id, kullanici.rol)
  const talepGorur = gor('talepler')
  const akuGorur = gor('aku')
  const otelGorur = gor('lastik-oteli')
  const randevuGorur = gor('randevular')
  const teklifGorur = gor('teklifler')
  const aranacakGorur = gor('aranacaklar')
  const siparisGorur = gor('siparisler')

  const talepler = useListe(talepGorur ? 'talepler' : null, { esit: { durum: 'yeni' }, limit: 200 })
  const testler = useListe(akuGorur ? 'aku_testleri' : null, { aralik: { alan: 'test_tarihi', bas: gunEkle(bugun, -14) + 'T00:00:00' }, sirala: ['test_tarihi', false], sec: '*, musteri:musteriler(id,ad)' })
  const bekleyen = useListe(akuGorur ? 'aku_testleri' : null, { esit: { garanti_karari: 'beklemede' }, sirala: ['test_tarihi', true], sec: '*, musteri:musteriler(id,ad)' })
  const otel = useListe(otelGorur ? 'lastik_oteli' : null, { esit: { durum: 'depoda' }, sirala: ['hatirlatma_tarihi', true], sec: '*, musteri:musteriler(id,ad)' })
  const randevular = useListe(randevuGorur ? 'randevular' : null, { esit: { tarih: bugun }, sirala: ['saat', true] })
  const onayBekleyen = useListe(randevuGorur ? 'randevular' : null, { esit: { durum: 'yeni' }, sirala: null })
  const teklifler = useListe(teklifGorur ? 'teklifler' : null, { icinde: { durum: ['taslak', 'gonderildi'] }, sirala: ['olusturma', false] })
  const kabul = useListe(teklifGorur ? 'teklifler' : null, { esit: { durum: 'kabul' }, aralik: { alan: 'olusturma', bas: bugun.slice(0, 8) + '01T00:00:00' }, sirala: null })
  const aranacak = useAranacaklar(aranacakGorur)
  const siparisler = useListe(siparisGorur ? 'siparisler' : null, { icinde: { durum: ['bekliyor', 'geldi'] }, sirala: null, limit: 1000 })

  const satisGorur = gor('satislar')
  const stokGorur = gor('stok')
  const servisGorur = gor('servis')
  const sb = useSubeler()
  const satis = useIslev(satisGorur ? 'satis_ozeti' : null, { p_bas: gunEkle(bugun, -13), p_bit: bugun }, ['satislar'])
  const stok = useStok(stokGorur)
  const transferler = useListe(stokGorur && sb.coklu ? 'transferler' : null, { icinde: { durum: ['istendi', 'yolda'] }, sirala: ['olusturma', false] })
  const isler = useListe(servisGorur ? 'is_emirleri' : null, { icinde: { durum: ACIK_DURUM }, sirala: ['tahmini', true] })


  const yukleniyor = [satis, stok, transferler, isler, talepler, testler, bekleyen, otel, randevular, onayBekleyen, teklifler, kabul, aranacak, siparisler].some((x) => x.yukleniyor)
  const yeni = talepler.veri ?? []
  const testListe = testler.veri ?? []
  const garantiBekleyen = bekleyen.veri ?? []
  const bugunTest = testListe.filter((t) => gunISO(t.test_tarihi) === bugun)
  const depo = otel.veri ?? []
  const lastikSayisi = depo.reduce((t, x) => t + x.adet, 0)
  const geciken = depo.filter((x) => x.hatirlatma_tarihi && x.hatirlatma_tarihi < bugun)
  const yaklasan = depo.filter((x) => x.hatirlatma_tarihi && x.hatirlatma_tarihi >= bugun && gunFarki(bugun, x.hatirlatma_tarihi) <= 30)
  const bugunRandevu = (randevular.veri ?? []).filter((r) => YER_TUTAR.includes(r.durum))
  // Panelde iptaller gösterilmez; gelmeyenler kalır ki aranabilsin
  const gununListesi = (randevular.veri ?? []).filter((r) => r.durum !== 'iptal')
  const simdi = simdiSaat()
  const siradaki = bugunRandevu.find((r) => r.saat >= simdi && r.durum !== 'geldi')
  const acikTeklif = teklifler.veri ?? []
  const cevapBekleyen = acikTeklif.filter((t) => t.durum === 'gonderildi')
  const kabulToplam = (kabul.veri ?? []).reduce((s, t) => s + Number(t.toplam), 0)
  const acikSiparis = siparisler.veri ?? []
  const gecikenSiparis = acikSiparis.filter((x) => gecikti(x, bugun))
  const gelenSiparis = acikSiparis.filter((x) => x.durum === 'geldi')

  const gunler = Array.from({ length: 14 }, (_, i) => gunEkle(bugun, i - 13))
  const grafik = gunler.map((g) => ({
    anahtar: g,
    etiket: new Date(g + 'T12:00:00').getDate(),
    uzun: tarihKisa(g),
    deger: testListe.filter((t) => gunISO(t.test_tarihi) === g).length,
  }))

  const satisSatir = satis.veri ?? []
  const bugunSatis = topla(satisSatir.filter((x) => x.tarih === bugun))
  const dunSatis = topla(satisSatir.filter((x) => x.tarih === gunEkle(bugun, -1)))
  const satisGrafik = gunler.map((g) => ({ anahtar: g, etiket: new Date(g + 'T12:00:00').getDate(), uzun: tarihKisa(g), deger: Math.round(topla(satisSatir.filter((x) => x.tarih === g)).toplam) }))
  const subeSatis = sb.subeler.filter((x) => sb.hepsi || x.id === sb.benim?.id).map((x) => ({ ad: x.ad, deger: topla(satisSatir.filter((y) => y.tarih === bugun && y.sube_id === x.id)).toplam })).sort((a, b) => b.deger - a.deger)
  const benimSube = (id) => sb.hepsi || id === sb.benim?.id
  const azalan = (stok.urunler ?? []).flatMap((u) => [...u.subeler.values()].filter((k) => benimSube(k.sube_id) && azaldiMi(k)).map((k) => ({ ...k, urun: u })))
  // İlgilenecek şube: istenen transferi gönderen, yoldakini teslim alan
  const bekleyenTransfer = (transferler.veri ?? []).filter((t) => benimSube(t.durum === 'istendi' ? t.kaynak_id : t.hedef_id))
  const servisteki = isler.veri ?? []

  // Üstteki cümle yalnız iş bekleyen konuları söyler (aciliyet sırasıyla en çok üç); sayıların tamamı kutularda
  const cumleler = [
    bekleyenTransfer.length > 0 && `${bekleyenTransfer.length} stok transferi bekliyor`,
    siparisGorur && gecikenSiparis.length > 0 && `${gecikenSiparis.length} sipariş gecikti`,
    talepGorur && yeni.length > 0 && `${yeni.length} yeni talep yanıt bekliyor`,
    akuGorur && garantiBekleyen.length > 0 && `${garantiBekleyen.length} garanti başvurusu karar bekliyor`,
    siparisGorur && gelenSiparis.length > 0 && `${gelenSiparis.length} siparişin ürünü geldi`,
    aranacakGorur && aranacak.liste.length > 0 && `${aranacak.liste.length} kişi aranmayı bekliyor`,
    teklifGorur && cevapBekleyen.length > 0 && `${cevapBekleyen.length} teklif cevap bekliyor`,
  ]
    .filter(Boolean)
    .slice(0, 3)
  const ozet = cumleler.length
    ? (cumleler.length > 1 ? `${cumleler.slice(0, -1).join(', ')} ve ${cumleler.at(-1)}` : cumleler[0]).replace(/^./, (c) => c.toLocaleUpperCase('tr')) + '.'
    : 'Bekleyen iş yok.'

  const kutular = [
    satisGorur && <Kutu key="sa" etiket={sb.coklu && !sb.hepsi ? `${sb.benim.ad} · bugünkü satış` : 'Bugünkü satış'} deger={tl(bugunSatis.toplam)} alt={`${bugunSatis.adet} satış · dün ${tl(dunSatis.toplam)}`} to="/satislar" />,
    servisGorur && <Kutu key="sv" etiket="Servisteki araç" deger={servisteki.length} alt={`${servisteki.filter((e) => e.durum === 'hazir').length} araç teslime hazır`} to="/servis" />,
    stokGorur && <Kutu key="st" etiket="Azalan ürün" deger={azalan.length} alt={bekleyenTransfer.length ? `${bekleyenTransfer.length} transfer bekliyor` : 'En az miktarın altında'} to={bekleyenTransfer.length ? '/stok?t=transfer' : '/stok'} />,
    talepGorur && <Kutu key="t" etiket="Yeni talep" deger={yeni.length} alt={yeni[0] ? `Son: ${goreli(yeni[0].olusturma)}` : 'Hepsi yanıtlandı'} to="/talepler" />,
    randevuGorur && <Kutu key="r" etiket="Bugünkü randevu" deger={bugunRandevu.length} alt={onayBekleyen.veri?.length ? `${onayBekleyen.veri.length} talep onay bekliyor` : siradaki ? `Sıradaki ${siradaki.saat}` : 'Bugün için sırada kimse yok'} to={onayBekleyen.veri?.length ? '/randevular?f=onay' : '/randevular'} />,
    aranacakGorur && <Kutu key="a" etiket="Aranacak" deger={aranacak.liste.length} alt={aranacak.liste[0] ? ARAMA_KONU[aranacak.liste[0].konu] : 'Liste boş'} to="/aranacaklar" />,
    teklifGorur && <Kutu key="k" etiket="Açık teklif" deger={acikTeklif.length} alt={`Bu ay kabul: ${para(kabulToplam)}`} to="/teklifler" />,
    akuGorur && !aranacakGorur && <Kutu key="b" etiket="Bugünkü akü testi" deger={bugunTest.length} alt={`Son 14 günde ${testListe.length}`} to="/aku" />,
    akuGorur && <Kutu key="g" etiket="Karar bekleyen garanti" deger={garantiBekleyen.length} alt={garantiBekleyen[0] ? `En eskisi ${gunFarki(gunISO(garantiBekleyen[0].test_tarihi), bugun)} gündür` : 'Bekleyen yok'} to="/aku?f=bekleyen" />,
    otelGorur && <Kutu key="o" etiket="Depodaki lastik" deger={depo.length} alt={`set · ${lastikSayisi} lastik`} to="/lastik-oteli" />,
    siparisGorur && <Kutu key="s" etiket="Açık sipariş" deger={acikSiparis.length} alt={gecikenSiparis.length ? `${gecikenSiparis.length} gecikmiş` : gelenSiparis.length ? `${gelenSiparis.length} ürün geldi` : 'Gecikme yok'} to={gecikenSiparis.length ? '/siparisler?d=gecikmis' : '/siparisler'} />,
  ]
    .filter(Boolean)
    .sort((a, b) => SIRA.indexOf(a.key) - SIRA.indexOf(b.key))
    .slice(0, 8)
  const izgara = { 1: 'lg:grid-cols-2', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-3 2xl:grid-cols-6', 7: 'lg:grid-cols-4', 8: 'lg:grid-cols-4' }[kutular.length] ?? 'lg:grid-cols-4'

  // Üstte iki geniş kart (satış ve yanındaki), altta iki sütun; role göre kart sayısı değişse de boşluk kalmaz
  const kartlar = [
    satisGorur && (
      <Kart key="satis" baslik="Satış · son 14 gün" sag={<TumuBag to="/satislar" />}>
                <CubukGrafik yukseklik="h-[150px] lg:h-[236px]" veriler={satisGrafik} bicimle={tl} ozet="Son 14 günün cirosu" />
              </Kart>
    ),
    satisGorur && sb.coklu && sb.hepsi && (
      <Kart key="sube" baslik="Şubelerin bugünkü satışı" sag={<span className="tnum text-[12.5px] text-soluk">{tl(bugunSatis.toplam)}</span>}>
                <Dagilim satirlar={subeSatis} bos="Bugün satış yok" />
              </Kart>
    ),
    servisGorur && (
      <Kart key="servis" baslik="Servisteki araçlar" sag={<TumuBag to="/servis" />} govde="">
                {servisteki.length ? (
                  <ul className="divide-y divide-cizgi">
                    {servisteki.slice(0, 5).map((e) => <Satir key={e.id} to={`/servis?ac=${e.id}`} sol={<><span className="tnum font-medium">{e.plaka}</span> <span className="text-soluk">· {[e.marka, e.model].filter(Boolean).join(' ')}</span></>} alt={e.sikayet} sag={<Rozet ton={SERVIS_DURUM[e.durum].ton}>{SERVIS_DURUM[e.durum].ad}</Rozet>} />)}
                  </ul>
                ) : (
                  <Bos baslik="Serviste araç yok" />
                )}
              </Kart>
    ),
    randevuGorur && (
      <Kart key="randevu" baslik="Bugünün randevuları" sag={<TumuBag to="/randevular" />} govde="">
                {gununListesi.length ? (
                  <ul className="divide-y divide-cizgi">
                    {gununListesi.slice(0, 7).map((r) => (
                      <Satir
                        key={r.id}
                        to={`/randevular?ac=${r.id}&gun=${r.tarih}`}
                        sol={<><span className="tnum mr-3 inline-block w-10 font-medium">{r.saat}</span>{r.plaka ? <span className="tnum">{r.plaka}</span> : r.ad}{r.plaka && <span className="text-soluk"> · {r.ad}</span>}</>}
                        alt={islemMetni(r.islemler)}
                        sag={r.durum !== 'onaylandi' ? <Rozet ton={RANDEVU_DURUM[r.durum].ton}>{RANDEVU_DURUM[r.durum].ad}</Rozet> : null}
                      />
                    ))}
                  </ul>
                ) : (
                  <Bos baslik="Bugün randevu yok" metin={(randevular.veri ?? []).length ? 'Bugünkü randevuların hepsi iptal edildi.' : null} />
                )}
              </Kart>
    ),
    aranacakGorur && (
      <Kart key="aranacak" baslik="Aranacaklar" sag={<TumuBag to="/aranacaklar" />} govde="">
                {aranacak.liste.length ? (
                  <ul className="divide-y divide-cizgi">
                    {aranacak.liste.slice(0, 6).map((k) => (
                      <Satir key={k.anahtar} to="/aranacaklar" sol={<><span className="font-medium">{k.ad}</span>{k.plaka && <span className="tnum text-[13px] text-soluk"> · {k.plaka}</span>}</>} alt={k.neden} sag={ARAMA_KONU[k.konu]} />
                    ))}
                  </ul>
                ) : (
                  <Bos baslik="Aranacak kimse yok" />
                )}
              </Kart>
    ),
    !aranacakGorur && otelGorur && (
      <Kart key="otel" baslik="Lastik oteli hatırlatmaları" sag={<TumuBag to="/lastik-oteli?f=hatirlatma" />} govde="">
                  {geciken.length + yaklasan.length ? (
                    <ul className="divide-y divide-cizgi">
                      {[...geciken, ...yaklasan].slice(0, 5).map((x) => (
                        <Satir
                          key={x.id}
                          to={`/lastik-oteli?ac=${x.id}`}
                          sol={<><span className="tnum text-[13px]">{x.plaka}</span> <span className="text-soluk">· {x.musteri?.ad}</span></>}
                          alt={`${x.kod} · ${x.ebat} · ${x.mevsim === 'kis' ? 'kış' : 'yaz'} lastiği`}
                          sag={x.hatirlatma_tarihi < bugun ? <Rozet ton="uyari">{gunFarki(x.hatirlatma_tarihi, bugun)} gün geçti</Rozet> : tarihKisa(x.hatirlatma_tarihi)}
                        />
                      ))}
                    </ul>
                  ) : (
                    <Bos baslik="Yaklaşan hatırlatma yok" metin="Önümüzdeki 30 günde mevsim değişimi için aranacak müşteri yok." />
                  )}
                </Kart>
    ),
    talepGorur && (
      <Kart key="talep" baslik="Yeni talepler" sag={<TumuBag to="/talepler" />} govde="">
                {yeni.length ? (
                  <ul className="divide-y divide-cizgi">
                    {yeni.slice(0, 5).map((t) => (
                      <Satir key={t.id} to={`/talepler?ac=${t.id}`} sol={<><span className="font-medium">{t.ad}</span> <span className="text-soluk">· {KONULAR[t.konu]}</span></>} alt={talepOzet(t) || t.mesaj} sag={goreli(t.olusturma)} />
                    ))}
                  </ul>
                ) : (
                  <Bos baslik="Yeni talep yok" />
                )}
              </Kart>
    ),
    teklifGorur && (
      <Kart key="teklif" baslik="Cevap bekleyen teklifler" sag={<TumuBag to="/teklifler?d=gonderildi" />} govde="">
                {cevapBekleyen.length ? (
                  <ul className="divide-y divide-cizgi">
                    {cevapBekleyen.slice(0, 5).map((t) => (
                      <Satir key={t.id} to={`/teklifler?ac=${t.id}`} sol={<><span className="font-medium">{t.ad}</span> <span className="tnum text-[13px] text-soluk">· {para(t.toplam)}</span></>} alt={`${t.kod} · ${teklifOzet(t.kalemler)}`} sag={goreli(t.gonderim_tarihi ?? t.olusturma)} />
                    ))}
                  </ul>
                ) : (
                  <Bos baslik="Cevap bekleyen teklif yok" />
                )}
              </Kart>
    ),
    akuGorur && (
      <Kart key="garanti" baslik="Karar bekleyen garanti başvuruları" govde="">
                {garantiBekleyen.length ? (
                  <ul className="divide-y divide-cizgi">
                    {garantiBekleyen.slice(0, 5).map((t) => (
                      <Satir key={t.id} to={`/aku?ac=${t.id}`} sol={<><span className="tnum text-[13px]">{t.plaka}</span> <span className="text-soluk">· {t.musteri?.ad}</span></>} alt={`${t.kod} · sağlık %${t.saglik} · ${volt(t.voltaj)} V`} sag={`${gunFarki(gunISO(t.test_tarihi), bugun)} gün`} />
                    ))}
                  </ul>
                ) : (
                  <Bos baslik="Bekleyen başvuru yok" />
                )}
              </Kart>
    ),
    stokGorur && azalan.length > 0 && (
      <Kart key="azalan" baslik="Azalan ürünler" sag={<TumuBag to="/stok" />} govde="">
                <ul className="divide-y divide-cizgi">
                  {azalan.slice(0, 5).map((k) => <Satir key={k.urun.id + k.sube_id} to={`/stok?t=${k.urun.tur}&ac=${k.urun.id}`} sol={urunAdi(k.urun)} alt={sb.coklu ? sb.ad(k.sube_id) : `En az ${k.min_adet} olmalı`} sag={<span className="tnum">{k.adet} adet</span>} />)}
                </ul>
              </Kart>
    ),
    akuGorur && (
      <Kart key="akugraf" baslik="Akü testleri · son 14 gün" sag={<span className="tnum text-[12.5px] text-soluk">Bugün {bugunTest.length}</span>}>
                <CubukGrafik yukseklik="h-[150px] lg:h-[236px]" veriler={grafik} ozet={`Son 14 günde ${testListe.length} akü testi`} />
              </Kart>
    ),
  ].filter(Boolean)
  const ust = kartlar.slice(0, 2)
  const alt = kartlar.slice(2)

  return (
    <>
      <SayfaBaslik baslik={`Merhaba, ${kullanici.ad.split(' ')[0]}`} alt={new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())} />
      {yukleniyor ? (
        <Yukleniyor />
      ) : (
        <div className="space-y-5">
          {ozet && <p className="max-w-[70ch] text-[15px] leading-relaxed text-yazi-2">{ozet}</p>}

          <div className={`grid grid-cols-2 gap-3 md:grid-cols-3 ${izgara}`}>{kutular}</div>

          <div className={`grid gap-5 ${satisGorur ? 'xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]' : 'items-start xl:grid-cols-2'}`}>{ust}</div>
          <div className="grid items-start gap-5 xl:grid-cols-2">
            {[0, 1].map((i) => <div key={i} className="min-w-0 space-y-5">{alt.filter((_, j) => j % 2 === i)}</div>)}
          </div>
        </div>
      )}
    </>
  )
}
