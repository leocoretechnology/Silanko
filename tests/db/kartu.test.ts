import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { AKUN, buatDb, sebagai } from './harness'

let db: PGlite
let nelayan: string // nelayan yang punya akun (dari seed)
const satu = async <T = any>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows[0] as T
const buat = async (oleh: string, untuk = nelayan) => (await satu('select layanan_buat_kartu($1, $2) as t', [oleh, untuk])).t as string
const masuk = async (token: string) => (await satu('select layanan_masuk_kartu($1) as u', [token])).u as string | null

beforeAll(async () => {
  db = await buatDb()
  nelayan = (await satu('select nelayan_id from profiles where id = $1', [AKUN.nelayan])).nelayan_id
  const { kampung_id } = await satu('select kampung_id from nelayan where id = $1', [nelayan])
  await db.query('delete from fasilitator_kampung where fasilitator_id = $1', [AKUN.fasil])
  await db.query('insert into fasilitator_kampung (fasilitator_id, kampung_id) values ($1, $2)', [AKUN.fasil, kampung_id])
}, 180_000)

describe('kartu masuk', () => {
  it('kartu fasilitator bisa dipakai masuk, dan kode aslinya tidak disimpan', async () => {
    const token = await buat(AKUN.fasil)
    expect(token).toMatch(/^[0-9a-f]{64}$/)
    expect(await masuk(token)).toBe((await satu('select username from profiles where id = $1', [AKUN.nelayan])).username)
    expect((await satu('select token_hash from app.kartu_masuk where nelayan_id = $1', [nelayan])).token_hash).not.toBe(token)
    expect(await masuk('0'.repeat(64))).toBeNull()
  })

  it('cetak ulang mematikan kartu lama; dibatalkan berarti tidak bisa masuk', async () => {
    const lama = await buat(AKUN.fasil)
    const baru = await buat(AKUN.super)
    expect(await masuk(lama)).toBeNull()
    expect(await masuk(baru)).not.toBeNull()
    await db.query('select layanan_cabut_kartu($1, $2)', [AKUN.fasil, nelayan])
    expect(await masuk(baru)).toBeNull()
  })

  it('akun nonaktif tidak bisa masuk dan tidak bisa dibuatkan kartu', async () => {
    const token = await buat(AKUN.super)
    await db.query('update profiles set aktif = false where id = $1', [AKUN.nelayan])
    expect(await masuk(token)).toBeNull()
    await expect(buat(AKUN.super)).rejects.toThrow(/nonaktif/)
    await db.query('update profiles set aktif = true where id = $1', [AKUN.nelayan])
  })

  it('selain super admin dan fasilitator kampungnya ditolak', async () => {
    for (const siapa of [AKUN.dinas, AKUN.pengelola, AKUN.petugas, AKUN.nelayan])
      await expect(buat(siapa)).rejects.toThrow(/Tidak berhak/)
    const luar = await satu(`select id from nelayan where kampung_id not in
      (select kampung_id from fasilitator_kampung where fasilitator_id = $1) limit 1`, [AKUN.fasil])
    await expect(buat(AKUN.fasil, luar.id)).rejects.toThrow(/Tidak berhak/)
  })

  it('pengguna aplikasi tidak bisa memanggil fungsi layanan atau membaca tabel kartu', async () => {
    for (const siapa of [null, AKUN.fasil, AKUN.super]) {
      await expect(sebagai(db, siapa, 'select layanan_masuk_kartu($1)', ['x'])).rejects.toThrow(/permission denied/)
      await expect(sebagai(db, siapa, 'select layanan_buat_kartu($1, $2)', [AKUN.super, nelayan])).rejects.toThrow(/permission denied/)
      await expect(sebagai(db, siapa, 'select * from app.kartu_masuk')).rejects.toThrow(/permission denied/)
    }
  })
})
