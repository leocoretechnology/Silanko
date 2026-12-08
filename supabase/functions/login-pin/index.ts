// Login username + PIN dengan penguncian 5 kali salah selama 15 menit.
import { admin, anon, balas, cors } from '../_shared/http.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const body = await req.json()
    const username = String(body.username ?? '').trim().toLowerCase()
    const pin = String(body.pin ?? '')
    if (!/^[a-z0-9-]{3,30}$/.test(username) || !/^\d{6}$/.test(pin)) return balas({ pesan: 'Username atau PIN salah.' }, 400)

    const db = admin()
    const mulai = await db.rpc('layanan_mulai_login', { p_username: username })
    if (mulai.error) throw mulai.error
    if (!mulai.data.boleh) return balas({ pesan: 'Akun terkunci karena PIN salah 5 kali. Coba lagi dalam 15 menit.' }, 429)

    const pw = await db.rpc('layanan_password_pin', { p_username: username, p_pin: pin })
    if (pw.error) throw pw.error
    const { data, error } = await anon().auth.signInWithPassword({ email: `${username}@silanko.local`, password: pw.data })
    if (error || !data.session) {
      const sisa = mulai.data.sisa_percobaan
      return balas({ pesan: sisa > 0 ? `Username atau PIN salah. Sisa percobaan: ${sisa}.` : 'PIN salah 5 kali. Akun terkunci 15 menit.' }, 401)
    }
    await db.rpc('layanan_login_berhasil', { p_username: username })
    return balas({ access_token: data.session.access_token, refresh_token: data.session.refresh_token })
  } catch (e) {
    console.error(e)
    return balas({ pesan: 'Terjadi gangguan di server.' }, 500)
  }
})
