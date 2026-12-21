/* Biçimlendirme ve doğrulama yardımcıları. Saat dilimi her zaman İstanbul. */

const TZ = 'Europe/Istanbul'

/** "0532 111 22 33", "+90 532…", "5321112233" → "5321112233"; geçersizse null */
export function telefonTemizle(s) {
  let d = String(s ?? '').replace(/\D/g, '')
  if (d.startsWith('90') && d.length === 12) d = d.slice(2)
  if (d.startsWith('0')) d = d.slice(1)
  return /^[1-9]\d{9}$/.test(d) ? d : null
}

/** "5321112233" → "0532 111 22 33" */
export function telefonGoster(t) {
  if (!t) return ''
  const d = String(t)
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`
}

export const telLink = (t) => `tel:+90${t}`
export const waLink = (t, metin = '') => `https://wa.me/90${t}${metin ? `?text=${encodeURIComponent(metin)}` : ''}`

/** "35abc123" / "35 abc 123" → "35 ABC 123"; geçersizse null (veritabanındaki plaka_duzelt ile aynı) */
export function plakaDuzelt(s) {
  const m = String(s ?? '')
    .replace(/\s/g, '')
    .toUpperCase()
    .match(/^(\d{2})([A-Z]{1,3})(\d{2,5})$/)
  return m ? `${m[1]} ${m[2]} ${m[3]}` : null
}

const fTarih = new Intl.DateTimeFormat('tr-TR', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' })
const fTarihKisa = new Intl.DateTimeFormat('tr-TR', { timeZone: TZ, day: 'numeric', month: 'short' })
const fSaat = new Intl.DateTimeFormat('tr-TR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
const fGun = new Intl.DateTimeFormat('en-CA', { timeZone: TZ })

/** İstanbul'a göre "YYYY-MM-DD" */
export const gunISO = (d = new Date()) => fGun.format(new Date(d))
export const tarih = (d) => (d ? fTarih.format(new Date(d.length === 10 ? d + 'T12:00:00' : d)) : '')
export const tarihKisa = (d) => (d ? fTarihKisa.format(new Date(d.length === 10 ? d + 'T12:00:00' : d)) : '')
export const saat = (d) => (d ? fSaat.format(new Date(d)) : '')
export const tarihSaat = (d) => (d ? `${tarih(d)} ${saat(d)}` : '')

/** "şimdi", "12 dk önce", "3 sa önce", "dün 14:20", "12 Ara" */
export function goreli(d, simdi = new Date()) {
  if (!d) return ''
  const t = new Date(d)
  const dk = Math.round((simdi - t) / 60000)
  if (dk < 1) return 'şimdi'
  if (dk < 60) return `${dk} dk önce`
  if (gunISO(t) === gunISO(simdi)) return `${Math.floor(dk / 60)} sa önce`
  const dun = new Date(simdi)
  dun.setDate(dun.getDate() - 1)
  if (gunISO(t) === gunISO(dun)) return `dün ${saat(t)}`
  return tarihKisa(t)
}

/** İki "YYYY-MM-DD" arası gün farkı (b − a) */
export const gunFarki = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000)
export const gunEkle = (iso, n) => {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** ISO hafta günü: 1 = Pazartesi … 7 = Pazar ("YYYY-MM-DD" için) */
export const isoGun = (iso) => ((new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1
export const GUNLER = { 1: 'Pazartesi', 2: 'Salı', 3: 'Çarşamba', 4: 'Perşembe', 5: 'Cuma', 6: 'Cumartesi', 7: 'Pazar' }
const fGunUzun = new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long', weekday: 'long' })
/** "YYYY-MM-DD" → "15 Aralık Salı" */
export const gunUzun = (iso) => (iso ? fGunUzun.format(new Date(iso + 'T12:00:00Z')) : '')
/** İstanbul'a göre şu anki saat "HH:MM" */
export const simdiSaat = () => saat(new Date())

const fSayi = new Intl.NumberFormat('tr-TR')
export const sayi = (n, basamak) =>
  n == null || n === '' ? '' : basamak != null ? new Intl.NumberFormat('tr-TR', { minimumFractionDigits: basamak, maximumFractionDigits: basamak }).format(n) : fSayi.format(n)

const fPara = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** 1234.5 → "₺1.234,50" */
export const para = (n) => (n == null || n === '' || !Number.isFinite(Number(n)) ? '' : fPara.format(Number(n)))
/** Kuruş yuvarlama */
export const yuvarla = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

/** Elle yazılan sayı: "1.250,50" · "1250,5" · "1250.5" · "₺ 1.250" → 1250.5; okunamazsa null */
export function sayiOku(s) {
  let t = String(s ?? '').trim().replace(/[₺\s]/g, '')
  if (!t) return null
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** Voltaj hep iki basamak: 12,40 */
export const volt = (x) => (x == null || x === '' ? '' : sayi(Number(x), 2))

/** Ad soyaddan baş harfler: "Ayşe Demir" → "AD" */
export const basHarf = (ad = '') =>
  ad
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toLocaleUpperCase('tr'))
    .join('')

/** DOT kodunun son 4 hanesi (HHYY) → yaş (yıl); geçersizse null */
export function dotYasi(dot, simdi = new Date()) {
  const s = String(dot ?? '').replace(/\D/g, '')
  if (s.length !== 4) return null
  const hafta = +s.slice(0, 2)
  const yil = 2000 + +s.slice(2)
  if (hafta < 1 || hafta > 53) return null
  const uretim = new Date(Date.UTC(yil, 0, 1 + (hafta - 1) * 7))
  if (uretim > simdi) return null
  return Math.floor((simdi - uretim) / (365.25 * 86400000))
}

/** Veritabanı hatasını personelin anlayacağı cümleye çevirir */
const HATALAR = [
  ['garantide_olcum_zorunlu', 'Garanti başvurusunda voltaj, ölçülen CCA ve sağlık yüzdesi girilmeli.'],
  ['red_gerekcesiz_olmaz', 'Garanti kabul edilmediyse gerekçeyi yazın (en az 10 karakter).'],
  ['teslimde_tarih', 'Teslim tarihi girilmeli.'],
  ['teklif_kalem', 'Teklifte en az bir kalem olmalı.'],
  ['siparis_kalem', 'Siparişte en az bir ürün olmalı.'],
  ['siparis_tarih', 'Beklenen tarih siparişten önce olamaz.'],
  ['siparis_gelis', 'Geliş tarihi girilmeli.'],
  ['siparis_teslim', 'Teslim tarihi girilmeli.'],
  ['musteriler_cari_kodu_check', 'Cari kodu en fazla 40 karakter olabilir.'],
  ['davet_yok', 'Bu e-posta adresi için hesap açılmamış. Yöneticinizden sizi Ayarlar’dan eklemesini isteyin.'],
  ['Database error saving new user', 'Bu e-posta adresi için hesap açılmamış. Yöneticinizden sizi Ayarlar’dan eklemesini isteyin.'],
  ['Signups not allowed', 'Bu e-posta adresi için hesap açılmamış. Yöneticinizden sizi Ayarlar’dan eklemesini isteyin.'],
  ['yalniz_yonetici', 'Bu işlemi yalnız yönetici yapabilir.'],
  ['kendi_hesabi', 'Kendi hesabınızın rolünü buradan değiştiremezsiniz.'],
  ['gecersiz_eposta', 'E-posta adresi geçerli değil.'],
  ['davet_eposta', 'E-posta adresi geçerli değil.'],
  ['gecersiz_ad', 'Ad soyad 2–80 karakter olmalı.'],
  ['davet_ad', 'Ad soyad 2–80 karakter olmalı.'],
  ['gecersiz_rol', 'Geçerli bir rol seçin.'],
  ['davetler_eposta_key', 'Bu e-posta için zaten davet var.'],
  ['firma_ad_uzunluk', 'Firma adı 2–80 karakter olmalı.'],
  ['firma_unvan_uzunluk', 'Ticari unvan en fazla 160 karakter olabilir.'],
  ['firma_adres_uzunluk', 'Adres en fazla 250 karakter olabilir.'],
  ['firma_telefon_bicim', 'Telefon yalnız rakam, boşluk ve + ( ) - içerebilir.'],
  ['firma_eposta_bicim', 'E-posta adresi geçerli değil.'],
  ['Token has expired or is invalid', 'Kod hatalı ya da süresi dolmuş. Yeni kod isteyin.'],
  ['Email rate limit exceeded', 'Çok sık kod istendi. Birkaç dakika sonra yeniden deneyin.'],
  ['For security purposes, you can only request this', 'Güvenlik için kısa aralıklarla kod istenemez. Bir dakika sonra yeniden deneyin.'],
  ['New password should be different', 'Yeni şifre eskisiyle aynı olamaz.'],
  ['Password should be at least', 'Şifre en az 8 karakter olmalı.'],
  ['randevu_islem', 'En az bir işlem seçin.'],
  ['randevu_sube', 'Şube seçin.'],
  ['randevu kapalı', 'Siteden randevu şu an kapalı. Lütfen telefonla arayın.'],
  ['saat dolu', 'Bu saat az önce doldu. Başka bir saat seçin.'],
  ['saat çok yakın', 'Bu saat çok yakın. Daha ileri bir saat seçin.'],
  ['saat çalışma saatleri dışında', 'Bu saat uygun değil. Başka bir saat seçin.'],
  ['o gün kapalı', 'Bu gün kapalıyız. Başka bir gün seçin.'],
  ['telefon geçersiz', 'Telefon 10 haneli olmalı: 0532 111 22 33'],
  ['çok fazla randevu', 'Kısa sürede çok fazla randevu istendi. Lütfen telefonla arayın.'],
  ['kvkk onayı gerekli', 'Devam etmek için onay kutusunu işaretleyin.'],
  ['stok_yetersiz', 'Bu şubede yeterli stok yok. Önce stok girişi yapın ya da başka şubeden isteyin.'],
  ['stok_adet', 'Adet tam sayı olmalı ve sıfırdan küçük olamaz.'],
  ['stok_urun_sube_key', 'Bu ürünün bu şubede stok kaydı zaten var.'],
  ['transfer_ayni_sube', 'Ürün aynı şubeden istenemez.'],
  ['transfer_durum', 'Bu kayıt başka biri tarafından güncellendi; sayfayı yenileyin.'],
  ['satis_kalem', 'Satışta en az bir kalem olmalı.'],
  ['satis_odeme', 'Ödeme şeklini seçin.'],
  ['satis_cari_musteri', 'Açık hesap için müşteri seçilmeli.'],
  ['satis_iptal_neden', 'İptal nedenini yazın.'],
  ['satis_zaten_iptal', 'Bu satış zaten iptal edilmiş.'],
  ['urun_lastik', 'Lastikte ebat yazılmalı.'],
  ['urun_aku', 'Aküde kapasite (Ah) yazılmalı.'],
  ['urun_jant', 'Jantta çap (inç) yazılmalı.'],
  ['urun_fiyat', 'Satış fiyatı yazılmalı.'],
  ['urunler_kod_key', 'Bu stok kodu başka bir üründe kullanılıyor.'],
  ['gorusme_metin', 'Görüşme notu yazın.'],
  ['gorusme_musteri', 'Müşteri seçin.'],
  ['is_emri_sikayet', 'Müşterinin şikâyetini ya da istenen işi yazın.'],
  ['is_emri_kapali', 'Bu iş emri zaten kapanmış.'],
  ['kampanya_tarih', 'Bitiş tarihi başlangıçtan önce olamaz.'],
  ['fiyat_listesi_fiyat', 'Fiyat sıfırdan küçük olamaz.'],
  ['Payload too large', 'Görsel çok büyük. Daha küçük bir dosya seçin.'],
  ['araclar_plaka_key', 'Bu plaka zaten kayıtlı.'],
  ['plaka_check', 'Plaka biçimi: 35 ABC 123'],
  ['telefon_check', 'Telefon 10 haneli olmalı: 0532 111 22 33'],
  ['row-level security', 'Bu işlem için yetkiniz yok.'],
  ['permission denied', 'Bu işlem için yetkiniz yok.'],
  ['Failed to fetch', 'Sunucuya ulaşılamadı. İnternet bağlantısını kontrol edin.'],
  ['Invalid login credentials', 'E-posta ya da şifre hatalı.'],
]
export function hataMetni(e) {
  const m = String(e?.message ?? e ?? '')
  return HATALAR.find(([k]) => m.includes(k))?.[1] ?? (m || 'Bir hata oluştu.')
}

/** Türkçe ayrılma eki: "Örnek Lastik" → "Örnek Lastik’ten", "Akü Market" → "Akü Market’ten" */
export function denEki(ad) {
  const s = String(ad).trim()
  const kucuk = s.toLocaleLowerCase('tr')
  const unlu = [...kucuk].reverse().find((h) => 'aıoueiöü'.includes(h))
  const ince = unlu && 'eiöü'.includes(unlu)
  const sert = 'fsştçkhp'.includes(kucuk.at(-1))
  return `${s}’${sert ? 't' : 'd'}${ince ? 'en' : 'an'}`
}

/** Türkçe bulunma eki: "Bornova" → "Bornova’da", "Yenişehir" → "Yenişehir’de" */
export const deEki = (ad) => denEki(ad).slice(0, -1)
