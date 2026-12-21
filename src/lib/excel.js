/* ==========================================================================
   Excel ve CSV okuma / yazma. Dış kütüphane yok; dosya tarayıcıda işlenir,
   sunucuya gönderilmez.

   tabloOku(dosya) → { satirlar: [[hücre, …], …], sayfa }
     Okur: .xlsx · .csv / .txt (; , ya da sekme ile ayrılmış) · bazı programların
     ".xls" adıyla verdiği HTML tablo ve "XML Elektronik Tablo 2003" dosyaları.
     Okumaz: eski ikili .xls (Excel 97–2003) ve PDF; kullanıcıya ne yapacağı söylenir.
     Hücre: sayı, metin ya da tarih ("YYYY-MM-DD" metni), boşsa null.

   excelYaz([{ ad, satirlar, genislik }]) → Blob (.xlsx)
     Hücre: metin, sayı, { tarih: "YYYY-MM-DD" }, { para: n } (₺ biçimli) ya da null.
     Her sayfanın ilk satırı başlık sayılır ve kalın yazılır.
   indir(blob, dosyaAdi)
   ========================================================================== */

export class DosyaHatasi extends Error {}

/* ------------------------------------------------------------ yardımcılar */

/** Başlık karşılaştırması için: küçük harf, Türkçe harfler sadeleşmiş, tek boşluk */
export const sade = (s) =>
  String(s ?? '')
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[̇]/g, '')
    .replace(/[^a-z0-9/]+/g, ' ')
    .trim()

/** Tutar: 1234.5 · "1.234,50" · "1,234.50" · "(1.234,50)" · "1.234,50-" · "₺1.234" → sayı; okunamazsa NaN */
export function tutarOku(v) {
  if (typeof v === 'number') return v
  if (v == null) return NaN
  let t = String(v).trim().replace(/[₺\s ]|TL|TRY/gi, '')
  if (!t) return NaN
  let eksi = false
  if (/^\(.*\)$/.test(t)) (eksi = true), (t = t.slice(1, -1))
  if (/-$/.test(t)) (eksi = true), (t = t.slice(0, -1))
  if (/^-/.test(t)) (eksi = !eksi), (t = t.slice(1))
  const v1 = t.lastIndexOf(','), n1 = t.lastIndexOf('.')
  if (v1 >= 0 && n1 >= 0) t = v1 > n1 ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  else if (v1 >= 0) t = /^\d{1,3}(,\d{3})+$/.test(t) && !/,\d{1,2}$/.test(t) ? t.replace(/,/g, '') : t.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return NaN
  const n = Number(t)
  return eksi ? -n : n
}

/** Boş hücre: null, boş metin ya da tek tire */
export const bosMu = (v) => v == null || (typeof v === 'string' && /^\s*[-–—]?\s*$/.test(v))
/** Borç / alacak hücresi: boşsa 0, okunamazsa NaN */
export const tutarSifir = (v) => (bosMu(v) ? 0 : tutarOku(v))

const seriTarih = (n, s1904 = false) => {
  const gun = Math.floor(n)
  const ms = s1904 ? Date.UTC(1904, 0, 1) + gun * 864e5 : Date.UTC(1899, 11, 30) + gun * 864e5
  return new Date(ms).toISOString().slice(0, 10)
}

/** Tarih: "YYYY-MM-DD" · "GG.AA.YYYY" · "GG/AA/YYYY" · "GG-AA-YY" · Excel seri sayısı → "YYYY-MM-DD"; okunamazsa null */
export function tarihOku(v) {
  if (v == null || v === '') return null
  if (v instanceof Date) return isNaN(v) ? null : v.toISOString().slice(0, 10)
  if (typeof v === 'number') return v > 20000 && v < 80000 ? seriTarih(v) : null
  const t = String(v).trim()
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})\b/)
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    const ay = +m[2], g = +m[1]
    if (ay < 1 || ay > 12 || g < 1 || g > 31) return null
    return `${y}-${String(ay).padStart(2, '0')}-${String(g).padStart(2, '0')}`
  }
  if (/^\d{5}(\.\d+)?$/.test(t)) return tarihOku(Number(t))
  return null
}

/* ------------------------------------------------------------------ okuma */

export async function tabloOku(dosya) {
  const tampon = await dosya.arrayBuffer()
  const b = new Uint8Array(tampon)
  if (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0)
    throw new DosyaHatasi('Bu dosya eski Excel 97–2003 (.xls) biçiminde. Excel’de açıp Dosya › Farklı Kaydet › “Excel Çalışma Kitabı (.xlsx)” seçin, sonra o dosyayı yükleyin.')
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) throw new DosyaHatasi('PDF dosyası okunamıyor. Programdan Excel (.xlsx) olarak dışa aktarıp yükleyin.')
  if (b[0] === 0x50 && b[1] === 0x4b) return xlsxOku(tampon)
  const metin = metneCevir(b)
  const bas = metin.slice(0, 2000).toLowerCase()
  if (bas.includes('urn:schemas-microsoft-com:office:spreadsheet')) return xml2003Oku(metin)
  if (bas.includes('<table') || bas.includes('<html')) return htmlOku(metin)
  return { satirlar: csvOku(metin), sayfa: dosya.name }
}

function metneCevir(b) {
  const utf = new TextDecoder('utf-8').decode(b)
  if (!utf.includes('�')) return utf.replace(/^﻿/, '')
  try {
    return new TextDecoder('windows-1254').decode(b)
  } catch {
    return utf
  }
}

function csvOku(metin) {
  const ilk = metin.split(/\r?\n/).slice(0, 10).join('\n')
  const say = (c) => (ilk.match(new RegExp(c === '\t' ? '\t' : `\\${c}`, 'g')) ?? []).length
  const ayrac = ['\t', ';', ','].reduce((a, c) => (say(c) > say(a) ? c : a), ';')
  const satirlar = []
  let satir = [], hucre = '', tirnak = false
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i]
    if (tirnak) {
      if (c === '"' && metin[i + 1] === '"') (hucre += '"'), i++
      else if (c === '"') tirnak = false
      else hucre += c
    } else if (c === '"') tirnak = true
    else if (c === ayrac) satir.push(hucre), (hucre = '')
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && metin[i + 1] === '\n') i++
      satir.push(hucre), satirlar.push(satir), (satir = []), (hucre = '')
    } else hucre += c
  }
  if (hucre || satir.length) satir.push(hucre), satirlar.push(satir)
  return satirlar.map((s) => s.map((h) => (h.trim() === '' ? null : h.trim())))
}

function htmlOku(metin) {
  const doc = new DOMParser().parseFromString(metin, 'text/html')
  const tablo = [...doc.querySelectorAll('table')].sort((a, b) => b.rows.length - a.rows.length)[0]
  if (!tablo) throw new DosyaHatasi('Dosyada tablo bulunamadı.')
  return {
    sayfa: 'Tablo',
    satirlar: [...tablo.rows].map((r) => {
      const s = []
      for (const h of r.cells) {
        const t = h.textContent.replace(/\s+/g, ' ').trim()
        s.push(t === '' ? null : t)
        for (let k = 1; k < (h.colSpan || 1); k++) s.push(null)
      }
      return s
    }),
  }
}

function xml2003Oku(metin) {
  const doc = new DOMParser().parseFromString(metin, 'application/xml')
  const ws = doc.getElementsByTagNameNS('*', 'Worksheet')[0]
  if (!ws) throw new DosyaHatasi('Dosyada sayfa bulunamadı.')
  const satirlar = []
  for (const r of ws.getElementsByTagNameNS('*', 'Row')) {
    const s = []
    for (const c of r.getElementsByTagNameNS('*', 'Cell')) {
      const idx = c.getAttribute('ss:Index') ?? c.getAttributeNS('urn:schemas-microsoft-com:office:spreadsheet', 'Index')
      if (idx) while (s.length < +idx - 1) s.push(null)
      const d = c.getElementsByTagNameNS('*', 'Data')[0]
      const tur = d?.getAttribute('ss:Type') ?? d?.getAttributeNS('urn:schemas-microsoft-com:office:spreadsheet', 'Type')
      const t = d?.textContent ?? ''
      s.push(t === '' ? null : tur === 'Number' ? Number(t) : tur === 'DateTime' ? t.slice(0, 10) : t)
    }
    satirlar.push(s)
  }
  return { satirlar, sayfa: ws.getAttribute('ss:Name') ?? 'Sayfa1' }
}

/* ZIP: merkezi dizin + "deflate-raw" (tarayıcının kendi açıcısı) */
async function zipAc(tampon) {
  const v = new DataView(tampon)
  let son = -1
  for (let i = tampon.byteLength - 22; i >= Math.max(0, tampon.byteLength - 65557); i--)
    if (v.getUint32(i, true) === 0x06054b50) {
      son = i
      break
    }
  if (son < 0) throw new DosyaHatasi('Excel dosyası açılamadı (bozuk ya da eksik).')
  const adet = v.getUint16(son + 10, true)
  let p = v.getUint32(son + 16, true)
  const girdiler = new Map()
  const td = new TextDecoder()
  for (let i = 0; i < adet; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) break
    const yontem = v.getUint16(p + 10, true)
    const boy = v.getUint32(p + 20, true)
    const nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true)
    const yerel = v.getUint32(p + 42, true)
    const ad = td.decode(new Uint8Array(tampon, p + 46, nl))
    girdiler.set(ad, { yontem, boy, yerel })
    p += 46 + nl + el + cl
  }
  return async (ad) => {
    const g = girdiler.get(ad) ?? girdiler.get(ad.replace(/^\//, ''))
    if (!g) return null
    const nl = v.getUint16(g.yerel + 26, true), el = v.getUint16(g.yerel + 28, true)
    const veri = new Uint8Array(tampon, g.yerel + 30 + nl + el, g.boy)
    if (g.yontem === 0) return td.decode(veri)
    if (g.yontem !== 8) throw new DosyaHatasi('Excel dosyası desteklenmeyen biçimde sıkıştırılmış.')
    const akis = new Blob([veri]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    return td.decode(await new Response(akis).arrayBuffer())
  }
}

const xml = (s) => new DOMParser().parseFromString(s, 'application/xml')
const etiket = (kok, ad) => [...kok.getElementsByTagNameNS('*', ad)]

// Yerleşik tarih biçimleri (Excel numFmtId)
const TARIH_BICIM = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81])
const tarihKalibi = (kod) => {
  const k = String(kod).replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '').toLowerCase()
  return /[yd]/.test(k) || (/m/.test(k) && !/[hs]/.test(k))
}

async function xlsxOku(tampon) {
  const oku = await zipAc(tampon)
  const kitap = await oku('xl/workbook.xml')
  if (!kitap) throw new DosyaHatasi('Excel dosyasında çalışma kitabı bulunamadı.')
  const kd = xml(kitap)
  const s1904 = etiket(kd, 'workbookPr')[0]?.getAttribute('date1904') === '1' || etiket(kd, 'workbookPr')[0]?.getAttribute('date1904') === 'true'
  const sayfa = etiket(kd, 'sheet')[0]
  const rid = sayfa?.getAttribute('r:id') ?? sayfa?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')
  let yol = 'xl/worksheets/sheet1.xml'
  const iliski = await oku('xl/_rels/workbook.xml.rels')
  if (iliski && rid) {
    const r = etiket(xml(iliski), 'Relationship').find((x) => x.getAttribute('Id') === rid)
    const t = r?.getAttribute('Target')
    if (t) yol = t.startsWith('/') ? t.slice(1) : `xl/${t.replace(/^\.\//, '')}`
  }

  const ortak = []
  const ss = await oku('xl/sharedStrings.xml')
  if (ss)
    for (const si of etiket(xml(ss), 'si'))
      ortak.push(
        etiket(si, 't')
          .filter((t) => t.parentNode?.localName !== 'rPh')
          .map((t) => t.textContent)
          .join(''),
      )

  const tarihStil = new Set()
  const stil = await oku('xl/styles.xml')
  if (stil) {
    const sd = xml(stil)
    const ozel = new Map(etiket(sd, 'numFmt').map((n) => [+n.getAttribute('numFmtId'), n.getAttribute('formatCode')]))
    const xf = etiket(sd, 'cellXfs')[0]
    if (xf)
      [...xf.children].forEach((x, i) => {
        const id = +x.getAttribute('numFmtId')
        if (TARIH_BICIM.has(id) || (ozel.has(id) && tarihKalibi(ozel.get(id)))) tarihStil.add(i)
      })
  }

  const icerik = await oku(yol)
  if (!icerik) throw new DosyaHatasi('Excel dosyasında sayfa bulunamadı.')
  const sd = xml(icerik)
  const satirlar = []
  const sutun = (ref) => {
    let n = 0
    for (const c of ref.replace(/\d+$/, '')) n = n * 26 + (c.charCodeAt(0) - 64)
    return n - 1
  }
  for (const r of etiket(sd, 'row')) {
    const rn = +r.getAttribute('r') || satirlar.length + 1
    while (satirlar.length < rn - 1) satirlar.push([])
    const s = []
    for (const c of etiket(r, 'c')) {
      const ref = c.getAttribute('r')
      const i = ref ? sutun(ref) : s.length
      while (s.length < i) s.push(null)
      const t = c.getAttribute('t')
      const vEl = etiket(c, 'v')[0]
      const ham = vEl?.textContent ?? null
      let d = null
      if (t === 's') d = ham == null ? null : (ortak[+ham] ?? null)
      else if (t === 'inlineStr') d = etiket(c, 't').map((x) => x.textContent).join('')
      else if (t === 'str') d = ham
      else if (t === 'b') d = ham === '1'
      else if (t === 'e') d = null
      else if (ham != null && ham !== '') {
        const n = Number(ham)
        d = tarihStil.has(+(c.getAttribute('s') ?? -1)) ? seriTarih(n, s1904) : n
      }
      s[i] = typeof d === 'string' && d.trim() === '' ? null : d
    }
    satirlar.push(s)
  }
  return { satirlar, sayfa: sayfa?.getAttribute('name') ?? 'Sayfa1' }
}

/* ------------------------------------------------------------------ yazma */

const CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
const crc32 = (b) => {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function zipYap(dosyalar) {
  const te = new TextEncoder()
  const parcalar = [], merkez = []
  let ofset = 0
  for (const [ad, metin] of dosyalar) {
    const a = te.encode(ad), v = te.encode(metin), crc = crc32(v)
    const yerel = new DataView(new ArrayBuffer(30))
    yerel.setUint32(0, 0x04034b50, true)
    yerel.setUint16(4, 20, true)
    yerel.setUint16(6, 0x0800, true) // UTF-8 adlar
    yerel.setUint32(14, crc, true)
    yerel.setUint32(18, v.length, true)
    yerel.setUint32(22, v.length, true)
    yerel.setUint16(26, a.length, true)
    parcalar.push(new Uint8Array(yerel.buffer), a, v)
    const m = new DataView(new ArrayBuffer(46))
    m.setUint32(0, 0x02014b50, true)
    m.setUint16(4, 20, true)
    m.setUint16(6, 20, true)
    m.setUint16(8, 0x0800, true)
    m.setUint32(16, crc, true)
    m.setUint32(20, v.length, true)
    m.setUint32(24, v.length, true)
    m.setUint16(28, a.length, true)
    m.setUint32(42, ofset, true)
    merkez.push(new Uint8Array(m.buffer), a)
    ofset += 30 + a.length + v.length
  }
  const boy = merkez.reduce((s, p) => s + p.length, 0)
  const son = new DataView(new ArrayBuffer(22))
  son.setUint32(0, 0x06054b50, true)
  son.setUint16(8, dosyalar.length, true)
  son.setUint16(10, dosyalar.length, true)
  son.setUint32(12, boy, true)
  son.setUint32(16, ofset, true)
  return new Blob([...parcalar, ...merkez, new Uint8Array(son.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

const kac = (s) =>
  String(s)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
const harf = (i) => {
  let s = ''
  for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s
  return s
}
const tarihSeri = (iso) => (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5

// Stiller: 0 düz · 1 kalın başlık · 2 tarih · 3 para · 4 sayı
const STILLER = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd.mm.yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00\\ &quot;₺&quot;"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
</styleSheet>`

function sayfaXml({ satirlar, genislik = [] }) {
  const cols = genislik.length ? `<cols>${genislik.map((g, i) => `<col min="${i + 1}" max="${i + 1}" width="${g}" customWidth="1"/>`).join('')}</cols>` : ''
  const rows = satirlar
    .map((s, ri) => {
      const hucreler = s
        .map((d, ci) => {
          const ref = `${harf(ci)}${ri + 1}`
          if (d == null || d === '') return ''
          if (ri === 0) return `<c r="${ref}" t="inlineStr" s="1"><is><t xml:space="preserve">${kac(d)}</t></is></c>`
          if (typeof d === 'number' && Number.isFinite(d)) return `<c r="${ref}" s="${Number.isInteger(d) ? 0 : 4}"><v>${d}</v></c>`
          if (d?.tarih && /^\d{4}-\d{2}-\d{2}/.test(d.tarih)) return `<c r="${ref}" s="2"><v>${tarihSeri(d.tarih)}</v></c>`
          if (d?.para != null && Number.isFinite(Number(d.para))) return `<c r="${ref}" s="3"><v>${Number(d.para)}</v></c>`
          if (typeof d === 'boolean') return `<c r="${ref}" t="inlineStr"><is><t>${d ? 'Evet' : 'Hayır'}</t></is></c>`
          const t = typeof d === 'object' ? JSON.stringify(d) : String(d)
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${kac(t)}</t></is></c>`
        })
        .join('')
      return `<row r="${ri + 1}">${hucreler}</row>`
    })
    .join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${rows}</sheetData></worksheet>`
}

export function excelYaz(sayfalar) {
  const adlar = []
  const temizAd = (ad, i) => {
    let a = String(ad || `Sayfa${i + 1}`).replace(/[[\]:*?/\\]/g, ' ').slice(0, 31).trim() || `Sayfa${i + 1}`
    while (adlar.includes(a)) a = `${a.slice(0, 28)} ${i + 1}`
    adlar.push(a)
    return a
  }
  const ad = sayfalar.map((s, i) => temizAd(s.ad, i))
  const dosyalar = [
    [
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sayfalar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    ],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    [
      'xl/workbook.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${ad.map((a, i) => `<sheet name="${kac(a)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sayfalar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sayfalar.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', STILLER],
    ...sayfalar.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sayfaXml(s)]),
  ]
  return zipYap(dosyalar)
}

export function indir(blob, dosyaAdi) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = dosyaAdi
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/* ----------------------------------------------------- başlık satırı bulma */

/**
 * Başlık satırını ve sütunları bulur.
 * kurallar: { alan: [düzenli ifade, …] } — her alan için ilk tutan sütun alınır (sırayla denenir).
 * zorunlu: başlık satırında bulunması gereken alanlar.
 * → { bas: satır no, sutunlar: { alan: sütun no | -1 }, basliklar: [özgün başlıklar] }
 */
export function basliklariBul(satirlar, kurallar, zorunlu, bakilacak = 40) {
  for (let i = 0; i < Math.min(satirlar.length, bakilacak); i++) {
    const h = (satirlar[i] ?? []).map((x) => sade(x))
    if (h.filter(Boolean).length < 2) continue
    const sutunlar = {}
    const alinan = new Set()
    for (const [alan, ifadeler] of Object.entries(kurallar)) {
      sutunlar[alan] = -1
      for (const re of ifadeler) {
        const j = h.findIndex((x, k) => x && !alinan.has(k) && re.test(x))
        if (j >= 0) {
          sutunlar[alan] = j
          alinan.add(j)
          break
        }
      }
    }
    if (zorunlu.every((a) => sutunlar[a] >= 0)) return { bas: i, sutunlar, basliklar: (satirlar[i] ?? []).map((x) => (x == null ? '' : String(x).trim())) }
  }
  return null
}
