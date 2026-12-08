import { describe, expect, it } from 'vitest'
import { butuhAlasan, dibayar, totalIkan, validasiPotongBon } from '../../src/features/ikan/hitung'

describe('aturan potong bon', () => {
  it('potongan tidak boleh melebihi saldo maupun total', () => {
    expect(validasiPotongBon('potong_bon', 50_000, 100_000, 200_000)).toBeNull()
    expect(validasiPotongBon('potong_bon', 150_000, 100_000, 200_000)).toMatch(/saldo/)
    expect(validasiPotongBon('potong_bon', 90_000, 100_000, 80_000)).toMatch(/total/)
    expect(validasiPotongBon('potong_bon', 0, 100_000, 80_000)).not.toBeNull()
    expect(validasiPotongBon('tunai', 1, 100_000, 80_000)).not.toBeNull()
  })
  it('dibayar = total - potongan', () => {
    expect(dibayar(200_000, 'potong_bon', 50_000)).toBe(150_000)
    expect(dibayar(200_000, 'tunai', 50_000)).toBe(200_000)
  })
  it('total dan batas selisih harga 20%', () => {
    expect(totalIkan([{ jenis_ikan: 'a', grade: 'A', berat_kg: 2.5, harga_per_kg: 30_000 }])).toBe(75_000)
    expect(butuhAlasan(24_000, 30_000)).toBe(false)
    expect(butuhAlasan(23_999, 30_000)).toBe(true)
    expect(butuhAlasan(1, undefined)).toBe(false)
  })
})
