// Perhitungan kuota BBM di klien. Server mengulang semua aturan ini (trigger app.trg_bbm).
import { awalPeriode, tglWIT, type SatuanPeriode } from '../../lib/tanggal'

export interface SuratKuota {
  alokasi_liter: number
  total_alokasi_liter: number
  satuan_periode: SatuanPeriode
  /** pemakaian menurut data master terakhir */
  terpakai_liter?: number
  terpakai_periode_ini?: number
  periode_mulai?: string
}
export interface Pemakaian { liter: number; waktu: string }

export function sisaKuota(surat: SuratKuota, lokal: Pemakaian[] = [], saat: Date | string = new Date()) {
  const periode = awalPeriode(surat.satuan_periode, saat)
  const dasarPeriode = surat.periode_mulai === periode ? Number(surat.terpakai_periode_ini ?? 0) : 0
  const lokalPeriode = lokal.filter((t) => awalPeriode(surat.satuan_periode, t.waktu) === periode).reduce((a, t) => a + t.liter, 0)
  const terpakaiPeriode = dasarPeriode + lokalPeriode
  const terpakaiTotal = Number(surat.terpakai_liter ?? 0) + lokal.reduce((a, t) => a + t.liter, 0)
  const sisa = Math.max(0, Math.min(Number(surat.alokasi_liter) - terpakaiPeriode, Number(surat.total_alokasi_liter) - terpakaiTotal))
  return { periode, terpakaiPeriode, sisa: Math.round(sisa * 100) / 100 }
}

export interface KonteksBBM {
  surat: SuratKuota & { status: string; berlaku_mulai: string; berlaku_sampai: string; jenis_bbm: string; spbu_id: string }
  nelayan: { status_verifikasi: string; aktif: boolean }
  kapal: { jenis_bbm: string }
  spbu_id: string
  liter: number
  lokal: Pemakaian[]
  sudahIsiHariIni: boolean
  stok: number
  saat?: Date
}

/** galat = tidak boleh disimpan; perluOverride = hanya bisa diajukan ke pengelola */
export function validasiBBM(k: KonteksBBM) {
  const galat: string[] = []
  const perluOverride: string[] = []
  const peringatan: string[] = []
  const saat = k.saat ?? new Date()
  const hari = tglWIT(saat)
  const { sisa } = sisaKuota(k.surat, k.lokal, saat)

  if (k.surat.status !== 'aktif') galat.push('Surat rekomendasi tidak aktif.')
  if (hari < k.surat.berlaku_mulai || hari > k.surat.berlaku_sampai) galat.push('Tanggal di luar masa berlaku surat.')
  if (!k.nelayan.aktif || !['terverifikasi', 'perlu_cek'].includes(k.nelayan.status_verifikasi))
    galat.push('Nelayan belum terverifikasi.')
  if (k.nelayan.status_verifikasi === 'perlu_cek') peringatan.push('Data nelayan PERLU DICEK. Transaksi akan dicatat sebagai temuan.')
  if (k.surat.spbu_id !== k.spbu_id) galat.push('SPBU ini bukan penyalur tujuan surat.')
  if (k.kapal.jenis_bbm !== k.surat.jenis_bbm) peringatan.push(`Mesin kapal tercatat ${k.kapal.jenis_bbm}, surat untuk ${k.surat.jenis_bbm}.`)
  if (!(k.liter > 0)) galat.push('Isi jumlah liter.')
  if (k.liter > sisa) perluOverride.push(`Melebihi kuota periode ini (sisa ${sisa} L).`)
  if (k.sudahIsiHariIni) perluOverride.push('Kapal ini sudah mengisi BBM hari ini.')
  if (k.liter > k.stok) perluOverride.push(`Melebihi stok tercatat (${k.stok} L). Stok dicek ulang saat sinkron.`)

  return { galat, perluOverride, peringatan, sisa }
}
