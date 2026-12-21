import { describe, expect, it } from 'vitest'
import { ayarBirlestir, dilimeIndir, dilimler, gunSaatleri } from '../src/lib/firma-ayar'

// 2027-01-04 is a Monday, 2027-01-09 a Saturday, 2027-01-10 a Sunday
const ayar = ayarBirlestir({
  ozel_gunler: [
    { tarih: '2027-01-05', ad: 'Holiday', kapali: true },
    { tarih: '2027-01-06', ad: 'Short day', kapali: false, acilis: '09:00', kapanis: '11:00' },
  ],
})

describe('opening hours and appointment slots', () => {
  it('builds slots from opening to one interval before closing', () => {
    const d = dilimler(ayar, '2027-01-04')
    expect(d[0]).toBe('08:30')
    expect(d.at(-1)).toBe('18:00')
    expect(d).toHaveLength(20)
  })

  it('offers no slots on closed days', () => {
    expect(dilimler(ayar, '2027-01-10')).toEqual([])
    expect(dilimler(ayar, '2027-01-05')).toEqual([])
    expect(gunSaatleri(ayar, '2027-01-05').ozel.ad).toBe('Holiday')
  })

  it('lets a special day override the weekly hours', () => {
    expect(dilimler(ayar, '2027-01-06')).toEqual(['09:00', '09:30', '10:00', '10:30'])
  })

  it('snaps a time down to its slot', () => {
    expect(dilimeIndir(ayar, '2027-01-04', '09:40')).toBe('09:30')
    expect(dilimeIndir(ayar, '2027-01-04', '07:00')).toBe('08:30')
  })

  it('fills missing settings with safe defaults: online booking stays off', () => {
    expect(ayarBirlestir({}).randevu.sitede_acik).toBe(false)
  })
})
