import { describe, expect, it } from 'vitest'
import { parseAlokasi, periksaBaris } from '../../src/features/dinas/parser'

describe('parser alokasi', () => {
  it('per bulan', () => {
    expect(parseAlokasi('150 Liter/Bulan (Total 450 Liter)')).toEqual({ alokasi_liter: 150, satuan_periode: 'per_bulan', total: 450, jumlah_periode: 3 })
  })
  it('per minggu, spasi bebas, angka Indonesia, tanpa garis miring', () => {
    expect(parseAlokasi('40 liter / minggu (total 480 liter)').satuan_periode).toBe('per_minggu')
    expect(parseAlokasi('1.200 Liter/Bulan (Total 3.600 Liter)').alokasi_liter).toBe(1200)
    expect(parseAlokasi('37,5 LiterBulan (Total 75 Liter)').jumlah_periode).toBe(2)
  })
  it('menolak teks rusak atau total yang bukan kelipatan', () => {
    expect(() => parseAlokasi('150 liter')).toThrow()
    expect(() => parseAlokasi('')).toThrow()
    expect(() => parseAlokasi('150 Liter/Bulan (Total 400 Liter)')).toThrow(/kelipatan/)
  })
})

describe('pemeriksaan baris impor', () => {
  const r = (nik: string, nomor: string) => ({
    'Jenis BBM': 'JBKP Pertalite', 'Nomor Surat': nomor, Nama: 'A', NIK: nik, Alamat: 'Atuka', Sektor: 'Perikanan',
    'Sub Sektor': '', Penyalur: '8699904', 'Alokasi Volume': '150 Liter/Bulan (Total 450 Liter)', Status: 'Aktif', 'Alasan Pencabutan': '',
  })
  it('menandai NIK ganda dan luar wilayah, serta menyamarkan NIK di pratinjau', () => {
    const h = periksaBaris([r('9109000000000001', '1'), r('9109000000000001', '2'), r('9201000000000009', '3'), r('123', '4')], '2026-01-01')
    expect(h[0].peringatan).toEqual([])
    expect(h[1].peringatan[0]).toMatch(/ganda/)
    expect(h[2].peringatan[0]).toMatch(/9109/)
    expect(h[3].galat[0]).toMatch(/16 digit/)
    expect(h[3].data).toBeNull()
    expect(h[0].tampil.NIK).toBe('••••••••••••0001')
  })
})
