// Buat akun, aktif/nonaktif, reset PIN/password.
// super_admin: semua akun. pengelola_spbu: hanya petugas di SPBU-nya.
// Akses nelayan (kartu masuk, PIN): super_admin, atau fasilitator untuk nelayan di kampungnya.
import { admin, anon, balas, cors } from '../_shared/http.ts'

const ROLE = ['super_admin', 'admin_dinas', 'pengelola_spbu', 'petugas_spbu', 'fasilitator', 'nelayan']
const PAKAI_PIN = ['petugas_spbu', 'fasilitator', 'nelayan']

class Tolak extends Error {
  constructor(pesan: string, public status = 400) { super(pesan) }
}

const AKSI_NELAYAN = ['akses', 'kartu', 'cabut_kartu', 'pin_nelayan']

/** Hak diperiksa di database (layanan_akses_nelayan) sebelum apa pun dikerjakan */
async function aksesNelayan(db: ReturnType<typeof admin>, pengelola: string, b: Record<string, unknown>) {
  const p = { p_pengelola: pengelola, p_nelayan: String(b.nelayan_id ?? '') }
  const rpc = async (nama: string, arg: Record<string, unknown>) => {
    const r = await db.rpc(nama, arg)
    if (r.error) throw r.error.code === '42501' ? new Tolak(r.error.message, 403) : r.error
    return r.data
  }
  const n = await rpc('layanan_akses_nelayan', p)
  if (b.aksi === 'akses') return { punya_akun: Boolean(n.user_id), aktif: n.aktif, username: n.username, kartu_dibuat_at: n.kartu_dibuat_at }
  if (b.aksi === 'cabut_kartu') {
    await rpc('layanan_cabut_kartu', p)
    return { ok: true }
  }
  if (n.user_id && !n.aktif) throw new Tolak('Akun nelayan ini dinonaktifkan. Hubungi super admin.', 403)

  const pin = b.aksi === 'pin_nelayan' ? String(b.rahasia ?? '') : null
  if (pin !== null && !/^d{6}$/.test(pin)) throw new Tolak('PIN harus 6 digit.')

  const username: string = n.username ?? String(n.kode_nelayan).toLowerCase()
  let userId: string | null = n.user_id
  if (!userId) {
    // Akun baru tanpa PIN diberi password acak: hanya bisa masuk lewat kartu sampai PIN diatur
    const acak = crypto.randomUUID() + crypto.randomUUID()
    const dibuat = await db.auth.admin.createUser({ email: `${username}@silanko.local`, password: acak.slice(0, 64), email_confirm: true })
    if (dibuat.error) throw new Tolak(/registered|exists/i.test(dibuat.error.message) ? `Username ${username} sudah dipakai akun lain.` : dibuat.error.message)
    userId = dibuat.data.user.id
    const profil = await db.from('profiles').insert({ id: userId, nama: n.nama, role: 'nelayan', username, nelayan_id: p.p_nelayan })
    if (profil.error) {
      await db.auth.admin.deleteUser(userId!)
      throw new Tolak(/duplicate/i.test(profil.error.message) ? `Username ${username} sudah dipakai akun lain.` : profil.error.message)
    }
  }

  if (pin !== null) {
    const pw = await rpc('layanan_password_pin', { p_username: username, p_pin: pin })
    const r = await db.auth.admin.updateUserById(userId!, { password: pw })
    if (r.error) throw r.error
    await db.rpc('layanan_login_berhasil', { p_username: username }) // buka kunci akibat salah PIN
    await rpc('layanan_catat_reset_pin', p)
    return { ok: true, username }
  }
  const token = await rpc('layanan_buat_kartu', p)
  return { token, username, nama: n.nama, kode_nelayan: n.kode_nelayan, kampung: n.kampung, is_dummy: n.is_dummy }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const token = req.headers.get('Authorization') ?? ''
    const { data: u } = await anon().auth.getUser(token.replace(/^Bearer /, ''))
    if (!u.user) throw new Tolak('Harus login.', 401)

    const db = admin()
    const b = await req.json()
    if (AKSI_NELAYAN.includes(b.aksi)) return balas(await aksesNelayan(db, u.user.id, b))

    const { data: saya } = await db.from('profiles').select('role,spbu_id,aktif').eq('id', u.user.id).single()
    if (!saya?.aktif || !['super_admin', 'pengelola_spbu'].includes(saya.role)) throw new Tolak('Tidak berhak.', 403)
    const pengelola = saya.role === 'pengelola_spbu'

    const rahasia = async (role: string, username: string, nilai: string) => {
      if (PAKAI_PIN.includes(role)) {
        if (!/^\d{6}$/.test(nilai)) throw new Tolak('PIN harus 6 digit.')
        const r = await db.rpc('layanan_password_pin', { p_username: username, p_pin: nilai })
        if (r.error) throw r.error
        return r.data as string
      }
      if (nilai.length < 8 || nilai.length > 72) throw new Tolak('Password 8–72 karakter.')
      return nilai
    }

    if (b.aksi === 'buat') {
      const role = String(b.role)
      if (!ROLE.includes(role)) throw new Tolak('Role tidak dikenal.')
      if (pengelola && role !== 'petugas_spbu') throw new Tolak('Pengelola hanya boleh membuat petugas.', 403)
      const nama = String(b.nama ?? '').trim()
      if (!nama) throw new Tolak('Nama wajib diisi.')

      let username = String(b.username ?? '').trim().toLowerCase()
      let nelayanId: string | null = null
      if (role === 'nelayan') {
        const { data: n } = await db.from('nelayan').select('id,kode_nelayan').eq('id', b.nelayan_id).single()
        if (!n) throw new Tolak('Nelayan tidak ditemukan.')
        username = n.kode_nelayan.toLowerCase()
        nelayanId = n.id
      }
      let email: string
      if (PAKAI_PIN.includes(role)) {
        if (!/^[a-z0-9-]{3,30}$/.test(username)) throw new Tolak('Username 3–30 huruf kecil, angka, atau tanda hubung.')
        email = `${username}@silanko.local`
      } else {
        email = String(b.email ?? '').trim().toLowerCase()
        if (!email.includes('@') || email.endsWith('@silanko.local')) throw new Tolak('Email tidak valid.')
        username = email.split('@')[0]
      }
      const spbu = ['petugas_spbu', 'pengelola_spbu'].includes(role) ? (pengelola ? saya.spbu_id : b.spbu_id) : null

      const dibuat = await db.auth.admin.createUser({ email, password: await rahasia(role, username, String(b.rahasia ?? '')), email_confirm: true })
      if (dibuat.error) throw new Tolak(/registered|exists/i.test(dibuat.error.message) ? 'Username/email sudah dipakai.' : dibuat.error.message)
      const p = await db.from('profiles').insert({
        id: dibuat.data.user.id, nama, role, username, no_hp: b.no_hp || null, spbu_id: spbu, nelayan_id: nelayanId,
      })
      if (p.error) {
        await db.auth.admin.deleteUser(dibuat.data.user.id)
        throw new Tolak(/duplicate/i.test(p.error.message) ? 'Username sudah dipakai.' : p.error.message)
      }
      return balas({ ok: true })
    }

    const { data: target } = await db.from('profiles').select('id,role,username,spbu_id').eq('id', b.id).single()
    if (!target) throw new Tolak('Akun tidak ditemukan.', 404)
    if (target.id === u.user.id) throw new Tolak('Tidak bisa mengubah akun sendiri di sini.')
    if (pengelola && (target.role !== 'petugas_spbu' || target.spbu_id !== saya.spbu_id)) throw new Tolak('Tidak berhak atas akun ini.', 403)

    if (b.aksi === 'aktif') {
      const aktif = Boolean(b.aktif)
      const r = await db.from('profiles').update({ aktif }).eq('id', target.id)
      if (r.error) throw r.error
      await db.auth.admin.updateUserById(target.id, { ban_duration: aktif ? 'none' : '876000h' })
    } else if (b.aksi === 'reset') {
      const r = await db.auth.admin.updateUserById(target.id, { password: await rahasia(target.role, target.username, String(b.rahasia ?? '')) })
      if (r.error) throw r.error
      await db.rpc('layanan_login_berhasil', { p_username: target.username })
    } else throw new Tolak('Aksi tidak dikenal.')

    return balas({ ok: true })
  } catch (e) {
    if (e instanceof Tolak) return balas({ pesan: e.message }, e.status)
    console.error(e)
    return balas({ pesan: 'Terjadi gangguan di server.' }, 500)
  }
})
