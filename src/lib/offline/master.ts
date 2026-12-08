// Data master untuk kerja offline, plus efek transaksi lokal yang belum tercermin di server.
import { dbLokal, type ItemAntrean } from './db'
import { ok, semua, supabase } from '../supabase'
import { tglWIT } from '../tanggal'
import type { Profil } from '../types'

export interface Master {
  waktu: string
  hari: string
  kampung: any[]
  nelayan: any[]
  kapal: any[]
  surat: any[]
  hargaBbm: any[]
  hargaIkan: any[]
  barang: any[]
  saldoBon: any[]
  stokBbm: any[]
  isiHariIni: { nelayan_id: string; kapal_id: string }[]
  rataBbm: { nelayan_id: string; rata_liter: number }[]
}

export const KOLOM_NELAYAN =
  'id,kode_nelayan,nama,nik_last4,jenis_kelamin,kampung_id,alamat,no_hp,kelompok_nelayan,status_verifikasi,catatan_verifikasi,aktif,is_dummy'

export async function unduhMaster(p: Profil): Promise<Master> {
  const spbu = ['petugas_spbu', 'pengelola_spbu'].includes(p.role)
  const t = (nama: string, kolom = '*', urut = 'id') => semua(() => supabase.from(nama).select(kolom).order(urut))
  const [kampung, nelayan, kapal, rataBbm] = await Promise.all([
    t('kampung', '*', 'nama'), t('nelayan', KOLOM_NELAYAN, 'nama'), t('kapal'), ok(supabase.rpc('rata_bbm_3_trip')),
  ])
  const [surat, hargaBbm, hargaIkan, barang, saldoBon, stokBbm, isiHariIni] = spbu
    ? await Promise.all([
        t('v_kuota_bbm', '*', 'surat_id'), t('harga_bbm'), t('harga_ikan'), t('barang_perbekalan', '*', 'nama'),
        t('v_saldo_bon', '*', 'nelayan_id'),
        ok(supabase.from('v_stok_bbm').select('*').eq('spbu_id', p.spbu_id!)),
        ok(supabase.rpc('bbm_hari_ini')),
      ])
    : [[], [], [], [], [], [], []]
  const m: Master = {
    waktu: new Date().toISOString(), hari: tglWIT(), kampung, nelayan, kapal, rataBbm: rataBbm as any,
    surat, hargaBbm, hargaIkan, barang, saldoBon, stokBbm: stokBbm as any, isiHariIni: isiHariIni as any,
  }
  await dbLokal.master.put({ kunci: 'data', nilai: m })
  return m
}

/** Item antrean yang belum tercermin pada data master */
export const belumTercermin = (m: Master, antrean: ItemAntrean[]) =>
  antrean.filter((a) => a.status === 'pending' || (a.status === 'synced' && (a.synced_at ?? '') > m.waktu))

export function hargaAktif<T extends { berlaku_mulai: string }>(daftar: T[], cocok: (x: T) => boolean): T | undefined {
  const now = Date.now()
  return daftar
    .filter((x) => cocok(x) && Date.parse(x.berlaku_mulai) <= now)
    .sort((a, b) => Date.parse(b.berlaku_mulai) - Date.parse(a.berlaku_mulai))[0]
}

export const pemakaianLokal = (m: Master, antrean: ItemAntrean[], suratId: string) =>
  belumTercermin(m, antrean)
    .filter((a) => a.tipe === 'transaksi_bbm' && a.data.surat_rekomendasi_id === suratId)
    .map((a) => ({ liter: Number(a.data.liter), waktu: a.data.waktu_transaksi as string }))

export function sudahIsiHariIni(m: Master, antrean: ItemAntrean[], nelayanId: string, kapalId: string) {
  const hari = tglWIT()
  return (
    (m.hari === hari && m.isiHariIni.some((x) => x.nelayan_id === nelayanId && x.kapal_id === kapalId)) ||
    antrean.some((a) => a.tipe === 'transaksi_bbm' && ['pending', 'synced'].includes(a.status) &&
      a.data.nelayan_id === nelayanId && a.data.kapal_id === kapalId && tglWIT(a.data.waktu_transaksi) === hari)
  )
}

export function stokLokal(m: Master, antrean: ItemAntrean[], jenis: string) {
  const server = Number(m.stokBbm.find((s) => s.jenis_bbm === jenis)?.stok_liter ?? 0)
  const pakai = belumTercermin(m, antrean)
    .filter((a) => a.tipe === 'transaksi_bbm' && a.data.jenis_bbm === jenis)
    .reduce((x, a) => x + Number(a.data.liter), 0)
  return Math.round((server - pakai) * 100) / 100
}

export function saldoBonLokal(m: Master, antrean: ItemAntrean[], nelayanId: string) {
  let saldo = m.saldoBon.filter((s) => s.nelayan_id === nelayanId).reduce((a, s) => a + Number(s.saldo_rp), 0)
  for (const a of belumTercermin(m, antrean)) {
    if (a.data.nelayan_id !== nelayanId) continue
    if (a.tipe === 'transaksi_bbm' && a.data.metode_bayar !== 'tunai') saldo += Number(a.data.total_rp)
    if (a.tipe === 'transaksi_perbekalan' && a.data.metode_bayar === 'bon') saldo += Number(a.data.total_rp)
    if (a.tipe === 'pembelian_ikan') saldo -= Number(a.data.potongan_bon_rp || 0)
  }
  return saldo
}

export function stokBarangLokal(m: Master, antrean: ItemAntrean[], barangId: string) {
  let stok = Number(m.barang.find((b) => b.id === barangId)?.stok ?? 0)
  for (const a of belumTercermin(m, antrean))
    if (a.tipe === 'transaksi_perbekalan')
      for (const d of a.data.detail) if (d.barang_id === barangId) stok -= Number(d.qty)
  return stok
}
