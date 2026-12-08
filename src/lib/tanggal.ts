// Semua tanggal bisnis memakai WIT (Asia/Jayapura, UTC+9, tanpa DST).
export type SatuanPeriode = 'per_minggu' | 'per_bulan'

const WIT = 9 * 3600_000

/** Tanggal 'YYYY-MM-DD' menurut WIT */
export function tglWIT(w: Date | string = new Date()): string {
  return new Date(new Date(w).getTime() + WIT).toISOString().slice(0, 10)
}

/** Awal periode kuota: Senin (per minggu) atau tanggal 1 (per bulan) */
export function awalPeriode(satuan: SatuanPeriode, w: Date | string = new Date()): string {
  const d = new Date(tglWIT(w) + 'T00:00:00Z')
  if (satuan === 'per_bulan') d.setUTCDate(1)
  else d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

export function tambahHari(tgl: string, n: number): string {
  const d = new Date(tgl + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Awal hari WIT sebagai ISO UTC, untuk filter query */
export const awalHariISO = (tgl: string = tglWIT()) => new Date(tgl + 'T00:00:00+09:00').toISOString()
