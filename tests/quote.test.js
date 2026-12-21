import { describe, expect, it } from 'vitest'
import { hesapla } from '../src/moduller/teklifler/teklif-hesap'

describe('hesapla (quote totals)', () => {
  it('keeps the total the customer sees when prices include VAT', () => {
    const h = hesapla([{ ad: 'Tyre', adet: 4, fiyat: 3000, iskonto: 10, kdv: 20 }], true)
    expect(h.toplam).toBe(10800)
    expect(h.net).toBe(9000)
    expect(h.kdv).toBe(1800)
    expect(h.iskonto).toBe(1200)
  })

  it('adds VAT on top when prices exclude it', () => {
    const h = hesapla([{ ad: 'Tyre', adet: 4, fiyat: 2500, kdv: 20 }], false)
    expect(h.net).toBe(10000)
    expect(h.toplam).toBe(12000)
  })

  it('splits VAT by rate, highest first', () => {
    const h = hesapla([{ ad: 'Service', adet: 1, fiyat: 100, kdv: 10 }, { ad: 'Tyre', adet: 1, fiyat: 100, kdv: 20 }], false)
    expect(h.kdvler).toEqual([{ oran: 20, tutar: 20 }, { oran: 10, tutar: 10 }])
  })

  it('always balances: net + VAT = total, also with awkward cents', () => {
    for (const dahil of [true, false])
      for (let i = 1; i <= 200; i++) {
        const h = hesapla([{ adet: 3, fiyat: i * 7.77, iskonto: i % 30, kdv: 20 }, { adet: 1, fiyat: i * 1.13, kdv: 10 }], dahil)
        expect(h.net + h.kdv).toBeCloseTo(h.toplam, 2)
      }
  })

  it('clamps discounts to 0–100 % and survives empty input', () => {
    expect(hesapla([{ adet: 1, fiyat: 100, iskonto: 150 }]).toplam).toBe(0)
    expect(hesapla([{ adet: 1, fiyat: 100, iskonto: -20 }]).toplam).toBe(100)
    expect(hesapla([]).toplam).toBe(0)
  })
})
