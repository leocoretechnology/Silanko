// Login nelayan dengan Kartu Masuk: kode acak 256 bit dari QR ditukar dengan sesi.
import { admin, anon, balas, cors } from '../_shared/http.ts'

const TIDAK_BERLAKU = { pesan: 'Kartu tidak berlaku. Minta kartu baru ke fasilitator.' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const token = String((await req.json()).token ?? '')
    if (!/^[0-9a-f]{64}$/.test(token)) return balas(TIDAK_BERLAKU, 401)

    const db = admin()
    const cek = await db.rpc('layanan_masuk_kartu', { p_token: token })
    if (cek.error) throw cek.error
    if (!cek.data) return balas(TIDAK_BERLAKU, 401)

    // Buat sesi tanpa mengubah PIN: tautan sekali pakai yang langsung diverifikasi di server
    const tautan = await db.auth.admin.generateLink({ type: 'magiclink', email: `${cek.data}@silanko.local` })
    if (tautan.error) throw tautan.error
    const { data, error } = await anon().auth.verifyOtp({ token_hash: tautan.data.properties.hashed_token, type: 'email' })
    if (error || !data.session) throw error ?? new Error('Sesi tidak terbentuk')
    return balas({ access_token: data.session.access_token, refresh_token: data.session.refresh_token })
  } catch (e) {
    console.error(e)
    return balas({ pesan: 'Terjadi gangguan di server.' }, 500)
  }
})
