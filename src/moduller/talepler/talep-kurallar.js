export const KONULAR = { lastik: 'Lastik', aku: 'Akü', servis: 'Servis', jant: 'Jant', lastik_oteli: 'Lastik oteli', diger: 'Diğer' }
export const KAYNAKLAR = { web: 'Web sitesi', whatsapp: 'WhatsApp', telefon: 'Telefon', tezgah: 'Tezgâh' }
export const DURUMLAR = {
  yeni: { ad: 'Yeni', ton: 'koyu' },
  ulasildi: { ad: 'Ulaşıldı', ton: 'cizgi' },
  teklif: { ad: 'Teklif verildi', ton: 'uyari' },
  kazanildi: { ad: 'Satış yapıldı', ton: 'iyi' },
  kaybedildi: { ad: 'Kaybedildi', ton: 'kotu' },
}

/** Talebin tek satırlık özeti: "205/55 R16 · 4 adet · Kış" */
export function talepOzet(t) {
  const a = t.ayrinti ?? {}
  const p = {
    lastik: [a.ebat, a.adet && `${a.adet} adet`, a.mevsim, a.marka],
    aku: [a.arac],
    servis: [a.islem, a.arac],
    jant: [a.islem, a.jant],
    lastik_oteli: [a.islem, a.ebat],
    diger: [a.islem],
  }[t.konu] ?? []
  return p.filter(Boolean).join(' · ')
}
