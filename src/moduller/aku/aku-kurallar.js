/* Akü testi: sonuç önerisi ve etiketler. Öneri yalnız yol gösterir; sonucu test eden seçer. */

export const SONUCLAR = {
  iyi: { ad: 'İyi', ton: 'iyi', uzun: 'Akü sağlıklı' },
  sarj: { ad: 'Şarj edilmeli', ton: 'uyari', uzun: 'Akü şarj edilmeli' },
  degistir: { ad: 'Değiştirilmeli', ton: 'kotu', uzun: 'Akü değiştirilmeli' },
  arizali: { ad: 'Arızalı', ton: 'kotu', uzun: 'Akü arızalı' },
}

export const GARANTI_KARARLARI = {
  beklemede: { ad: 'Karar bekliyor', ton: 'uyari' },
  degisim: { ad: 'Değiştirildi', ton: 'iyi' },
  kabul_edilmedi: { ad: 'Kabul edilmedi', ton: 'kotu' },
}

export const SARJ_SISTEMI = { normal: 'Normal', dusuk: 'Düşük', yuksek: 'Yüksek' }

/**
 * Ölçümlerden sonuç önerisi.
 * Sağlık %50 altı ya da ölçülen CCA nominalin %65 altı → değiştirilmeli;
 * 12,4 V altı ya da şarj %70 altı → şarj edilmeli.
 */
export function sonucOner({ saglik, sarj, voltaj, olculen_cca, nominal_cca }) {
  const n = (v) => (v === '' || v == null ? null : Number(v))
  const [s, c, v, o, nom] = [n(saglik), n(sarj), n(voltaj), n(olculen_cca), n(nominal_cca)]
  if (s != null && s < 50) return { sonuc: 'degistir', neden: `sağlık %${s}` }
  if (o != null && nom && o < nom * 0.65) return { sonuc: 'degistir', neden: `ölçülen CCA nominalin %${Math.round((o / nom) * 100)}'i` }
  if (v != null && v < 12.4) return { sonuc: 'sarj', neden: `${String(v).replace('.', ',')} V` }
  if (c != null && c < 70) return { sonuc: 'sarj', neden: `şarj %${c}` }
  if (s == null && v == null && o == null) return { sonuc: null, neden: null }
  return { sonuc: 'iyi', neden: null }
}
