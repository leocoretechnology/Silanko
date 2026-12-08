import { describe, expect, it } from 'vitest'
import { sisaKuota, validasiBBM, type KonteksBBM } from '../../src/features/bbm/kuota'
import { awalPeriode, tglWIT } from '../../src/lib/tanggal'
import { BATAS_OFFLINE_MS, kedaluwarsa } from '../../src/features/auth/sesi'

const bulanan = { alokasi_liter: 150, total_alokasi_liter: 450, satuan_periode: 'per_bulan' as const }
const mingguan = { alokasi_liter: 40, total_alokasi_liter: 480, satuan_periode: 'per_minggu' as const }

describe('periode WIT', () => {
  it('pergantian hari mengikuti UTC+9', () => {
    expect(tglWIT('2026-01-31T14:59:00Z')).toBe('2026-01-31')
    expect(tglWIT('2026-01-31T15:00:00Z')).toBe('2026-02-01')
  })
  it('minggu dimulai Senin, termasuk lintas bulan', () => {
    expect(awalPeriode('per_minggu', '2026-03-01T03:00:00Z')).toBe('2026-02-23') // Minggu
    expect(awalPeriode('per_minggu', '2026-03-02T03:00:00Z')).toBe('2026-03-02') // Senin
  })
})

describe('kuota per bulan', () => {
  const lokal = [{ liter: 100, waktu: '2026-01-31T10:00:00+09:00' }]
  it('mengurangi sisa di bulan berjalan', () => {
    expect(sisaKuota(bulanan, lokal, '2026-01-31T20:00:00+09:00').sisa).toBe(50)
  })
  it('kembali penuh setelah ganti bulan', () => {
    expect(sisaKuota(bulanan, lokal, '2026-02-01T00:30:00+09:00').sisa).toBe(150)
  })
  it('data server periode lama tidak dihitung di periode baru, tetapi tetap mengurangi total', () => {
    const s = { ...bulanan, periode_mulai: '2026-01-01', terpakai_periode_ini: 150, terpakai_liter: 400 }
    expect(sisaKuota(s, [], '2026-01-15T00:00:00Z').sisa).toBe(0)
    expect(sisaKuota(s, [], '2026-02-15T00:00:00Z').sisa).toBe(50) // dibatasi sisa total 450-400
  })
})

describe('kuota per minggu', () => {
  it('satu minggu yang melintasi bulan tetap satu periode', () => {
    const lokal = [{ liter: 30, waktu: '2026-02-28T08:00:00+09:00' }]
    expect(sisaKuota(mingguan, lokal, '2026-03-01T08:00:00+09:00').sisa).toBe(10)
    expect(sisaKuota(mingguan, lokal, '2026-03-02T08:00:00+09:00').sisa).toBe(40)
  })
})

describe('validasi BBM', () => {
  const dasar: KonteksBBM = {
    surat: { ...bulanan, status: 'aktif', berlaku_mulai: '2026-01-01', berlaku_sampai: '2026-03-31', jenis_bbm: 'pertalite', spbu_id: 's' },
    nelayan: { status_verifikasi: 'terverifikasi', aktif: true }, kapal: { jenis_bbm: 'pertalite' },
    spbu_id: 's', liter: 20, lokal: [], sudahIsiHariIni: false, stok: 1000, saat: new Date('2026-02-10T00:00:00Z'),
  }
  it('lolos bila semua aturan terpenuhi', () => {
    const v = validasiBBM(dasar)
    expect([v.galat, v.perluOverride, v.peringatan]).toEqual([[], [], []])
  })
  it('kuota, harian, dan stok hanya bisa lewat override', () => {
    expect(validasiBBM({ ...dasar, liter: 200 }).perluOverride).toHaveLength(1)
    expect(validasiBBM({ ...dasar, sudahIsiHariIni: true, stok: 1 }).perluOverride).toHaveLength(2)
  })
  it('surat kedaluwarsa dan nelayan belum terverifikasi tidak boleh sama sekali', () => {
    expect(validasiBBM({ ...dasar, saat: new Date('2026-05-01T00:00:00Z') }).galat).toHaveLength(1)
    expect(validasiBBM({ ...dasar, nelayan: { status_verifikasi: 'menunggu', aktif: true } }).galat).toHaveLength(1)
  })
  it('perlu_cek boleh dengan peringatan', () => {
    const v = validasiBBM({ ...dasar, nelayan: { status_verifikasi: 'perlu_cek', aktif: true } })
    expect(v.galat).toEqual([])
    expect(v.peringatan).toHaveLength(1)
  })
})

describe('sesi offline', () => {
  it('berlaku sampai 7 hari', () => {
    const s = { profil: {} as never, terakhirOnline: 0 }
    expect(kedaluwarsa(s, BATAS_OFFLINE_MS)).toBe(false)
    expect(kedaluwarsa(s, BATAS_OFFLINE_MS + 1)).toBe(true)
  })
})
