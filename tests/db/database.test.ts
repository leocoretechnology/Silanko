import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { randomUUID } from 'node:crypto'
import { AKUN, SPBU, buatDb, sebagai } from './harness'

let db: PGlite
const satu = async <T = any>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows[0] as T

/** Nelayan + kapal + surat per bulan 100 L yang bersih untuk satu skenario. */
async function nelayanBaru(nama: string, nik: string, alokasi = 100) {
  const r = (await sebagai(db, AKUN.dinas, `select simpan_nelayan($1) as r`, [
    { nama, nik, kampung_id: (await satu('select id from kampung where nama = $1', ['Atuka'])).id },
  ]))[0].r
  await sebagai(db, AKUN.dinas, `update nelayan set status_verifikasi = 'terverifikasi' where id = $1`, [r.nelayan_id])
  const kapal = (await sebagai(db, AKUN.dinas,
    `insert into kapal (nelayan_id, nama_kapal, ukuran_gt, mesin_pk) values ($1, 'Uji', 1, 15) returning id`, [r.nelayan_id]))[0].id
  const surat = (await sebagai(db, AKUN.dinas,
    `insert into surat_rekomendasi (nomor_surat, nelayan_id, spbu_id, jenis_bbm, alokasi_liter, satuan_periode,
       jumlah_periode, berlaku_mulai, berlaku_sampai)
     values ($1, $2, $3, 'pertalite', $4, 'per_bulan', 3, current_date - 40, current_date + 40) returning id`,
    ['UJI/' + nik, r.nelayan_id, SPBU, alokasi]))[0].id
  return { nelayan: r.nelayan_id as string, kapal: kapal as string, surat: surat as string }
}

const itemBbm = (x: { nelayan: string; kapal: string; surat: string }, liter: number, waktu = new Date(), metode = 'tunai') => {
  const client_uuid = randomUUID()
  return {
    client_uuid, tipe: 'transaksi_bbm', waktu: waktu.toISOString(),
    data: { nelayan_id: x.nelayan, kapal_id: x.kapal, surat_rekomendasi_id: x.surat, jenis_bbm: 'pertalite',
      liter, waktu_transaksi: waktu.toISOString(), metode_bayar: metode, total_rp: 1 },
  }
}
const sync = async (items: unknown[], uid = AKUN.petugas) =>
  (await sebagai(db, uid, 'select sync_batch($1) as r', [{ items }]))[0].r.hasil as { status: string; alasan: string | null }[]

beforeAll(async () => { db = await buatDb() }, 180_000)

describe('seed', () => {
  it('membuat 30 nelayan dummy, 25 surat per bulan dan 5 per minggu', async () => {
    expect((await satu('select count(*)::int as n from nelayan where is_dummy')).n).toBe(30)
    const s = (await db.query<any>('select satuan_periode, count(*)::int as n from surat_rekomendasi group by 1 order by 1')).rows
    expect(s).toEqual([{ satuan_periode: 'per_minggu', n: 5 }, { satuan_periode: 'per_bulan', n: 25 }])
    expect((await satu('select count(*)::int as n from transaksi_bbm')).n).toBeGreaterThan(50)
    expect((await satu('select count(*)::int as n from pembelian_ikan where total_rp > 0')).n).toBeGreaterThan(50)
  })
})

describe('sinkronisasi', () => {
  it('idempoten: batch yang sama dikirim 2 kali tetap 1 data', async () => {
    const x = await nelayanBaru('Idem', '9109010101010001')
    const ikan = randomUUID()
    const items = [itemBbm(x, 20, new Date(), 'bon'), {
      client_uuid: ikan, tipe: 'pembelian_ikan', waktu: new Date(Date.now() + 1000).toISOString(),
      data: { nelayan_id: x.nelayan, waktu_transaksi: new Date().toISOString(), metode_bayar: 'potong_bon',
        potongan_bon_rp: 150000, total_rp: 999, detail: [{ jenis_ikan: 'Kakap', grade: 'A', berat_kg: 10, harga_per_kg: 35000 }] },
    }]
    expect((await sync(items)).map((h) => h.status)).toEqual(['synced', 'synced'])
    expect((await sync(items)).map((h) => h.status)).toEqual(['synced', 'synced'])
    expect((await satu('select count(*)::int as n from transaksi_bbm where nelayan_id = $1', [x.nelayan])).n).toBe(1)
    expect((await satu('select count(*)::int as n from pembelian_ikan_detail where pembelian_ikan_id = $1', [ikan])).n).toBe(1)
    const p = await satu('select total_rp::int, dibayar_rp::int, potongan_bon_rp::int from pembelian_ikan where id = $1', [ikan])
    expect(p).toEqual({ total_rp: 350000, dibayar_rp: 200000, potongan_bon_rp: 150000 }) // dihitung server
    expect((await satu('select sum(debit_rp - kredit_rp)::int as s from bon_nelayan where nelayan_id = $1', [x.nelayan])).s).toBe(50000)
  })

  it('menolak potongan bon yang melebihi saldo tanpa menggagalkan item lain', async () => {
    const x = await nelayanBaru('Bon', '9109010101010002')
    const ikan = {
      client_uuid: randomUUID(), tipe: 'pembelian_ikan', waktu: new Date(Date.now() - 1000).toISOString(),
      data: { nelayan_id: x.nelayan, waktu_transaksi: new Date().toISOString(), metode_bayar: 'potong_bon',
        potongan_bon_rp: 1000, detail: [{ jenis_ikan: 'Kakap', grade: 'A', berat_kg: 1, harga_per_kg: 35000 }] },
    }
    const h = await sync([ikan, itemBbm(x, 10)])
    expect(h.map((i) => i.status)).toEqual(['rejected', 'synced'])
    expect(h[0].alasan).toMatch(/saldo bon/)
    expect((await satu('select count(*)::int as n from pembelian_ikan where nelayan_id = $1', [x.nelayan])).n).toBe(0)
  })

  it('harga ikan menyimpang lebih dari 20% wajib alasan', async () => {
    const x = await nelayanBaru('Harga', '9109010101010003')
    const item = (alasan?: string) => ({
      client_uuid: randomUUID(), tipe: 'pembelian_ikan', waktu: new Date().toISOString(),
      data: { nelayan_id: x.nelayan, waktu_transaksi: new Date().toISOString(),
        detail: [{ jenis_ikan: 'Kakap', grade: 'A', berat_kg: 1, harga_per_kg: 20000, alasan_harga: alasan }] },
    })
    expect((await sync([item()]))[0].status).toBe('rejected')
    expect((await sync([item('ikan rusak')]))[0].status).toBe('synced')
  })

  it('stok perbekalan tidak boleh negatif', async () => {
    const x = await nelayanBaru('Stok', '9109010101010004')
    const barang = await satu('select id, stok::float from barang_perbekalan where nama = $1', ['Beras'])
    const h = await sync([{
      client_uuid: randomUUID(), tipe: 'transaksi_perbekalan', waktu: new Date().toISOString(),
      data: { nelayan_id: x.nelayan, waktu_transaksi: new Date().toISOString(), detail: [{ barang_id: barang.id, qty: barang.stok + 1 }] },
    }])
    expect(h[0].status).toBe('rejected')
    expect((await satu('select stok::float from barang_perbekalan where id = $1', [barang.id])).stok).toBe(barang.stok)
  })
})

describe('kuota dan override', () => {
  it('kuota berlebih menjadi konflik; hanya pengelola bisa override; tercatat di audit dan temuan', async () => {
    const x = await nelayanBaru('Kuota', '9109010101010005', 50)
    const item = itemBbm(x, 60)
    expect((await sync([item]))[0].status).toBe('conflict')
    expect((await satu('select count(*)::int as n from transaksi_bbm where nelayan_id = $1', [x.nelayan])).n).toBe(0)
    const m = await satu('select id from sync_masalah where client_uuid = $1', [item.client_uuid])
    await expect(sebagai(db, AKUN.petugas, `select putuskan_override($1, true, 'x')`, [m.id])).rejects.toThrow(/pengelola/)
    await expect(sebagai(db, AKUN.pengelola, `select putuskan_override($1, true, '')`, [m.id])).rejects.toThrow(/Alasan/)
    await sebagai(db, AKUN.pengelola, `select putuskan_override($1, true, 'cuaca buruk')`, [m.id])
    const t = await satu('select status_validasi, created_by, total_rp::int from transaksi_bbm where client_uuid = $1', [item.client_uuid])
    expect(t).toEqual({ status_validasi: 'override', created_by: AKUN.petugas, total_rp: 600000 })
    expect((await satu(`select count(*)::int as n from audit_log where aksi = 'override' and tabel = 'transaksi_bbm'`)).n).toBe(1)
    expect((await satu(`select count(*)::int as n from temuan_verifikasi where jenis = 'kuota_terlampaui'`)).n).toBe(1)
    expect((await sync([item]))[0].status).toBe('synced')
  })

  it('pengisian kedua di hari yang sama menjadi konflik', async () => {
    const x = await nelayanBaru('Harian', '9109010101010006')
    expect((await sync([itemBbm(x, 10)]))[0].status).toBe('synced')
    const h = await sync([itemBbm(x, 10)])
    expect(h[0].status).toBe('conflict')
    expect(h[0].alasan).toMatch(/Sudah ada pengisian/)
  })

  it('transaksi terhapus tidak bisa dipulihkan untuk melewati kuota', async () => {
    const x = await nelayanBaru('Pulih', '9109010101010009')
    const item = itemBbm(x, 10)
    await sync([item])
    await sebagai(db, AKUN.petugas, `select hapus_transaksi('transaksi_bbm', $1, 'salah')`, [item.client_uuid])
    await expect(sebagai(db, AKUN.petugas, 'update transaksi_bbm set deleted_at = null where id = $1', [item.client_uuid]))
      .rejects.toThrow(/tidak bisa dipulihkan/)
  })

  it('petugas tidak bisa memundurkan waktu lebih dari 14 hari, juga lewat insert langsung', async () => {
    const x = await nelayanBaru('Mundur', '9109010101010010')
    await expect(sebagai(db, AKUN.petugas,
      `insert into transaksi_bbm (spbu_id, surat_rekomendasi_id, nelayan_id, kapal_id, jenis_bbm, liter, waktu_transaksi)
       values ($1,$2,$3,$4,'pertalite',5, now() - interval '20 days')`, [SPBU, x.surat, x.nelayan, x.kapal])).rejects.toThrow(/14 hari/)
  })

  it('petugas tidak bisa memalsukan override lewat insert langsung', async () => {
    const x = await nelayanBaru('Palsu', '9109010101010007', 10)
    await expect(sebagai(db, AKUN.petugas,
      `insert into transaksi_bbm (spbu_id, surat_rekomendasi_id, nelayan_id, kapal_id, jenis_bbm, liter, status_validasi, alasan_override)
       values ($1,$2,$3,$4,'pertalite',50,'override','sendiri')`, [SPBU, x.surat, x.nelayan, x.kapal])).rejects.toThrow(/pengelola/)
  })

  it('alokasi vs realisasi cocok dengan jumlah transaksi', async () => {
    const a = (await sebagai(db, AKUN.dinas, 'select sum(realisasi_liter)::float as s from v_alokasi_realisasi_bulanan'))[0].s
    const b = (await satu(`select sum(liter)::float as s from transaksi_bbm where deleted_at is null and status_validasi <> 'ditolak'`)).s
    expect(a).toBe(b)
    const k = (await sebagai(db, AKUN.dinas, 'select sum(terpakai_liter)::float as s from v_kuota_bbm'))[0].s
    expect(k).toBe(b)
  })

  it('soft delete membalik bon dan butuh alasan', async () => {
    const x = await nelayanBaru('Hapus', '9109010101010008')
    const item = itemBbm(x, 10, new Date(), 'bon')
    await sync([item])
    await expect(sebagai(db, AKUN.petugas, `select hapus_transaksi('transaksi_bbm', $1, ' ')`, [item.client_uuid])).rejects.toThrow()
    await sebagai(db, AKUN.petugas, `select hapus_transaksi('transaksi_bbm', $1, 'salah input')`, [item.client_uuid])
    expect((await satu('select count(*)::int as n from bon_nelayan where nelayan_id = $1', [x.nelayan])).n).toBe(0)
  })
})

describe('impor surat dan aturan NIK', () => {
  it('mendeteksi NIK ganda dan NIK luar 9109', async () => {
    const row = (baris: number, nama: string, nik: string) => ({
      baris, nama, nik, nomor_surat: 'IMP/' + baris, alamat: 'Kampung Atuka', penyalur: '8699904', jenis_bbm: 'pertalite',
      sektor: 'Perikanan', alokasi_liter: 150, satuan_periode: 'per_bulan', jumlah_periode: 3, berlaku_mulai: '2026-01-01', status: 'aktif',
    })
    const r = (await sebagai(db, AKUN.dinas, 'select impor_surat($1, $2::jsonb) as r', ['uji.xlsx', JSON.stringify([
      row(1, 'Impor Satu', '9109555500000001'),
      row(2, 'Orang Lain', '9109555500000001'),
      row(3, 'Impor Luar', '9201555500000003'),
      row(4, 'Impor Satu', '9109555500000004'),
    ])]))[0].r
    expect(r.berhasil).toBe(3)
    expect(r.gagal).toBe(1)
    const jenis = (await db.query<any>(`select distinct t.jenis::text as j from temuan_verifikasi t
      join nelayan n on n.id = t.nelayan_id where n.nama like 'Impor%' order by 1`)).rows.map((x) => x.j)
    expect(jenis).toEqual(['nama_ganda_beda_nik', 'nik_ganda', 'nik_luar_wilayah'])
    expect((await satu(`select status_verifikasi from nelayan where nama = 'Impor Luar'`)).status_verifikasi).toBe('perlu_cek')
    expect((await satu(`select berlaku_sampai::text as s from surat_rekomendasi where nomor_surat = 'IMP/1'`)).s).toBe('2026-03-31')
  })

  it('NIK asli tidak tersimpan di mana pun', async () => {
    for (const t of ['nelayan', 'audit_log', 'temuan_verifikasi', 'import_batch', 'sync_masalah']) {
      expect((await satu(`select count(*)::int as n from ${t} x where to_jsonb(x)::text like '%9109555500000001%'`)).n).toBe(0)
    }
  })

  it('data dari fasilitator selalu menunggu', async () => {
    const kampung = (await satu(`select id from kampung where nama = 'Mioko'`)).id
    const id = randomUUID()
    const h = await sync([{ client_uuid: id, tipe: 'nelayan', waktu: new Date().toISOString(),
      data: { id, nama: 'Baru Fasil', nik: '9109777700000001', kampung_id: kampung } }], AKUN.fasil)
    expect(h[0].status).toBe('synced')
    expect((await satu('select status_verifikasi from nelayan where id = $1', [id])).status_verifikasi).toBe('menunggu')
    await expect(sebagai(db, AKUN.fasil, `update nelayan set status_verifikasi = 'terverifikasi' where id = $1`, [id])).rejects.toThrow()
  })
})

describe('RLS', () => {
  it('nelayan hanya melihat datanya sendiri', async () => {
    const saya = (await satu('select nelayan_id from profiles where id = $1', [AKUN.nelayan])).nelayan_id
    for (const t of ['transaksi_bbm', 'pembelian_ikan', 'transaksi_perbekalan', 'surat_rekomendasi', 'bon_nelayan', 'v_ringkasan_nelayan', 'v_kuota_bbm']) {
      const rows = await sebagai(db, AKUN.nelayan, `select nelayan_id from ${t}`)
      expect(rows.every((r) => r.nelayan_id === saya), t).toBe(true)
    }
    expect(await sebagai(db, AKUN.nelayan, 'select id from nelayan')).toEqual([{ id: saya }])
    expect(await sebagai(db, AKUN.nelayan, 'select * from transaksi_bbm where nelayan_id <> $1', [saya])).toEqual([])
  })

  it('anon hanya bisa membaca statistik publik, tanpa identitas', async () => {
    await expect(sebagai(db, null, 'select id from nelayan')).rejects.toThrow(/permission denied/)
    await expect(sebagai(db, null, 'select * from transaksi_bbm')).rejects.toThrow(/permission denied/)
    await expect(sebagai(db, null, `select simpan_nelayan('{}')`)).rejects.toThrow(/permission denied/)
    await expect(sebagai(db, null, `select layanan_password_pin('a','1')`)).rejects.toThrow(/permission denied/)
    const rows = await sebagai(db, null, 'select * from v_statistik_publik')
    expect(rows.length).toBeGreaterThan(0)
    expect(JSON.stringify(rows)).not.toMatch(/NLY-|Dummy [A-G]|nik/i)
  })

  it('nik_hash tidak bisa dibaca dan password PIN tidak bisa diminta pengguna', async () => {
    await expect(sebagai(db, AKUN.super, 'select nik_hash from nelayan')).rejects.toThrow(/permission denied/)
    await expect(sebagai(db, AKUN.super, `select layanan_password_pin('petugas1','123456')`)).rejects.toThrow(/permission denied/)
    await expect(sebagai(db, AKUN.petugas, `select app.hash_nik('1')`)).rejects.toThrow(/permission denied/)
    await expect(sebagai(db, AKUN.petugas, `select app.simpan_nelayan('{}')`)).rejects.toThrow(/permission denied/)
  })

  it('admin dinas tidak bisa mengubah transaksi', async () => {
    const r = await sebagai(db, AKUN.dinas, 'update transaksi_bbm set liter = 1 returning id')
    expect(r).toEqual([])
    expect(await sebagai(db, AKUN.dinas, 'delete from pembelian_ikan returning id')).toEqual([])
  })

  it('petugas tidak bisa mengubah harga', async () => {
    expect(await sebagai(db, AKUN.petugas, 'update harga_bbm set harga_per_liter = 1 returning id')).toEqual([])
  })
})

describe('PIN dan data dummy', () => {
  it('terkunci setelah 5 percobaan', async () => {
    for (let i = 0; i < 5; i++) expect((await satu(`select layanan_mulai_login('x1') as r`)).r.boleh).toBe(true)
    expect((await satu(`select layanan_mulai_login('x1') as r`)).r.boleh).toBe(false)
  })

  it('hapus data dummy menyisakan data asli', async () => {
    const asli = (await satu('select count(*)::int as n from nelayan where not is_dummy')).n
    await sebagai(db, AKUN.super, 'select hapus_data_dummy()')
    expect((await satu('select count(*)::int as n from nelayan where is_dummy')).n).toBe(0)
    expect((await satu('select count(*)::int as n from nelayan')).n).toBe(asli)
    await sebagai(db, AKUN.super, 'select buat_data_dummy(6, 1)')
    expect((await satu('select count(*)::int as n from nelayan where is_dummy')).n).toBe(6)
  }, 60_000)
})
