// Parser teks "150 Liter/Bulan (Total 450 Liter)" dan baris rekap surat rekomendasi.
import { keAngka } from '../../lib/format'

export interface Alokasi { alokasi_liter: number; satuan_periode: 'per_minggu' | 'per_bulan'; total: number; jumlah_periode: number }

export function parseAlokasi(teks: string): Alokasi {
  const m = String(teks ?? '').match(
    /^\s*([\d.,]+)\s*(?:liter|ltr|l)\s*(?:\/|per)?\s*(minggu|bulan)\s*\(\s*total\s*:?\s*([\d.,]+)\s*(?:liter|ltr|l)\s*\)\s*$/i,
  )
  if (!m) throw new Error(`Format alokasi tidak dikenali: "${teks}"`)
  const alokasi = keAngka(m[1])
  const total = keAngka(m[3])
  if (!(alokasi > 0) || !(total > 0)) throw new Error('Alokasi dan total harus lebih dari 0')
  const jumlah = Math.round((total / alokasi) * 1000) / 1000
  if (!Number.isInteger(jumlah)) throw new Error(`Total ${total} bukan kelipatan alokasi ${alokasi}`)
  return { alokasi_liter: alokasi, satuan_periode: m[2].toLowerCase() === 'minggu' ? 'per_minggu' : 'per_bulan', total, jumlah_periode: jumlah }
}

export const KOLOM_TEMPLATE = ['No', 'Jenis BBM', 'Nomor Surat', 'Nama', 'NIK', 'Alamat', 'Sektor', 'Sub Sektor', 'Penyalur', 'Alokasi Volume', 'Status', 'Alasan Pencabutan']

export interface BarisImpor { baris: number; data: Record<string, unknown> | null; tampil: Record<string, string>; galat: string[]; peringatan: string[] }

export function periksaBaris(rows: Record<string, string>[], berlakuMulai: string): BarisImpor[] {
  const nikLihat = new Set<string>()
  const suratLihat = new Set<string>()
  return rows.map((r, i) => {
    const galat: string[] = []
    const peringatan: string[] = []
    const g = (k: string) => String(r[k] ?? '').trim()
    const nik = g('NIK').replace(/\D/g, '')
    const bbm = /solar/i.test(g('Jenis BBM')) ? 'solar' : /pertalite|jbkp/i.test(g('Jenis BBM')) ? 'pertalite' : null
    const sektor = /transportasi/i.test(g('Sektor')) ? 'Transportasi Air' : /perikanan/i.test(g('Sektor')) ? 'Perikanan' : null
    const status = /cabut/i.test(g('Status')) ? 'dicabut' : /kedaluwarsa|kadaluarsa/i.test(g('Status')) ? 'kedaluwarsa' : 'aktif'
    let a: Alokasi | null = null
    try { a = parseAlokasi(g('Alokasi Volume')) } catch (e) { galat.push((e as Error).message) }
    if (!g('Nama')) galat.push('Nama kosong')
    if (!g('Nomor Surat')) galat.push('Nomor surat kosong')
    if (nik.length !== 16) galat.push('NIK harus 16 digit')
    else {
      if (!nik.startsWith('9109')) peringatan.push('NIK di luar Mimika (9109): akan jadi temuan')
      if (nikLihat.has(nik)) peringatan.push('NIK ganda dalam berkas: akan jadi temuan')
      nikLihat.add(nik)
    }
    if (suratLihat.has(g('Nomor Surat'))) galat.push('Nomor surat ganda dalam berkas')
    suratLihat.add(g('Nomor Surat'))
    if (!bbm) galat.push('Jenis BBM harus Pertalite atau Solar')
    if (!sektor) galat.push('Sektor harus Perikanan atau Transportasi Air')
    if (!g('Penyalur')) galat.push('Penyalur kosong')
    if (status === 'dicabut' && !g('Alasan Pencabutan')) galat.push('Alasan pencabutan wajib untuk surat dicabut')

    const baris = i + 2 // baris 1 = judul kolom
    return {
      baris, galat, peringatan,
      // NIK disamarkan di pratinjau
      tampil: { ...r, NIK: nik ? '••••••••••••' + nik.slice(-4) : '' },
      data: galat.length ? null : {
        baris, jenis_bbm: bbm, nomor_surat: g('Nomor Surat'), nama: g('Nama'), nik, alamat: g('Alamat'), sektor,
        sub_sektor: g('Sub Sektor'), penyalur: g('Penyalur'), alokasi_liter: a!.alokasi_liter, satuan_periode: a!.satuan_periode,
        jumlah_periode: a!.jumlah_periode, berlaku_mulai: berlakuMulai, status, alasan_pencabutan: g('Alasan Pencabutan'),
      },
    }
  })
}
