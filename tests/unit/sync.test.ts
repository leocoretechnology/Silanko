// Mesin sinkron asli (Dexie) melawan RPC sync_batch asli (PGlite).
import 'fake-indexeddb/auto'
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { DbLokal } from '../../src/lib/offline/db'
import { sinkronkan, type ItemKirim } from '../../src/lib/sync/engine'
import { AKUN, buatDb, sebagai } from '../db/harness'

let db: PGlite
beforeAll(async () => { db = await buatDb() }, 180_000)

const kirim = async (items: ItemKirim[]) =>
  (await sebagai(db, AKUN.petugas, 'select sync_batch($1) as r', [{ items }]))[0].r.hasil

describe('acceptance 1: 5 BBM + 3 setoran ikan offline lalu sinkron', () => {
  it('tidak menduplikasi walau balasan server hilang dan batch dikirim ulang', async () => {
    const lokal = new DbLokal('uji-sinkron')
    const sasaran = (await db.query<any>(`
      select s.id as surat, s.nelayan_id as nelayan, s.kapal_id as kapal from surat_rekomendasi s
      join nelayan n on n.id = s.nelayan_id
      where s.satuan_periode = 'per_bulan' and s.status = 'aktif'
        and app.sisa_periode(s.id, now()) >= 10
        and not exists (select 1 from transaksi_bbm t where t.nelayan_id = s.nelayan_id and app.tgl_wit(t.waktu_transaksi) = app.hari_ini())
      limit 5`)).rows
    expect(sasaran).toHaveLength(5)

    const hitung = async () => (await db.query<any>(
      `select (select count(*) from transaksi_bbm)::int as bbm, (select count(*) from pembelian_ikan)::int as ikan`)).rows[0]
    const awal = await hitung()

    const tambah = async (tipe: any, data: any) => lokal.antrean.add({
      client_uuid: crypto.randomUUID(), tipe, waktu: new Date().toISOString(), user_id: AKUN.petugas,
      status: 'pending', data, ringkas: tipe,
    })
    for (const s of sasaran)
      await tambah('transaksi_bbm', { nelayan_id: s.nelayan, kapal_id: s.kapal, surat_rekomendasi_id: s.surat,
        jenis_bbm: 'pertalite', liter: 10, waktu_transaksi: new Date().toISOString() })
    for (const s of sasaran.slice(0, 3))
      await tambah('pembelian_ikan', { nelayan_id: s.nelayan, waktu_transaksi: new Date().toISOString(),
        detail: [{ jenis_ikan: 'Kakap', grade: 'A', berat_kg: 4, harga_per_kg: 35000 }] })

    // Percobaan 1: server menyimpan, balasan hilang
    await expect(sinkronkan({ db: lokal, userId: AKUN.petugas, kirim: async (i) => { await kirim(i); throw new Error('putus') } }))
      .rejects.toThrow('putus')
    expect(await lokal.antrean.where('[user_id+status]').equals([AKUN.petugas, 'pending']).count()).toBe(8)

    // Percobaan 2: kirim ulang batch yang sama
    const r = await sinkronkan({ db: lokal, userId: AKUN.petugas, kirim })
    expect(r).toEqual({ synced: 8, rejected: 0, conflict: 0, error: 0 })
    expect(await hitung()).toEqual({ bbm: awal.bbm + 5, ikan: awal.ikan + 3 })
  })

  it('hanya mengirim antrean milik pengguna yang sedang masuk', async () => {
    const lokal = new DbLokal('uji-pemilik')
    await lokal.antrean.add({ client_uuid: crypto.randomUUID(), tipe: 'rencana_melaut', waktu: new Date().toISOString(),
      user_id: 'orang-lain', status: 'pending', data: {}, ringkas: '' })
    let terkirim = 0
    await sinkronkan({ db: lokal, userId: AKUN.petugas, kirim: async (i) => { terkirim += i.length; return [] } })
    expect(terkirim).toBe(0)
  })
})
