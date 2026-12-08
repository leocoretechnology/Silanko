export interface BarisIkan { jenis_ikan: string; grade: 'A' | 'B' | 'C'; berat_kg: number; harga_per_kg: number; alasan_harga?: string }

export const subtotal = (b: Pick<BarisIkan, 'berat_kg' | 'harga_per_kg'>) => Math.round((b.berat_kg || 0) * (b.harga_per_kg || 0))
export const totalIkan = (baris: BarisIkan[]) => baris.reduce((a, b) => a + subtotal(b), 0)

/** Aturan 13: selisih lebih dari 20% dari harga aktif wajib beralasan */
export const butuhAlasan = (harga: number, hargaAktif: number | undefined) =>
  hargaAktif !== undefined && Math.abs(harga - hargaAktif) > hargaAktif * 0.2

/** Aturan 14. Mengembalikan pesan galat, atau null bila sah. */
export function validasiPotongBon(metode: string, potongan: number, saldo: number, total: number): string | null {
  if (metode !== 'potong_bon') return potongan > 0 ? 'Potongan hanya untuk metode potong bon.' : null
  if (!(potongan > 0)) return 'Isi nilai potongan bon.'
  if (potongan > saldo) return 'Potongan melebihi saldo bon nelayan.'
  if (potongan > total) return 'Potongan melebihi total pembelian.'
  return null
}

export const dibayar = (total: number, metode: string, potongan: number) => total - (metode === 'potong_bon' ? potongan : 0)
