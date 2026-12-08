import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { ok, supabase } from '../../lib/supabase'
import { dbLokal } from '../../lib/offline/db'
import type { Profil } from '../../lib/types'
import { bacaSesi, hapusSesi, kedaluwarsa, simpanSesi } from './sesi'

interface Ctx {
  profil: Profil | null
  memuat: boolean
  pesan: string
  masukEmail: (email: string, password: string) => Promise<Profil>
  masukPin: (username: string, pin: string) => Promise<Profil>
  masukKartu: (token: string) => Promise<Profil>
  keluar: () => Promise<void>
}
const AuthCtx = createContext<Ctx>(null!)
export const useAuth = () => useContext(AuthCtx)
/** Dipakai di halaman yang sudah dijaga */
export const useProfil = () => useContext(AuthCtx).profil!

async function ambilProfil(): Promise<Profil> {
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new Error('Sesi tidak berlaku, silakan masuk lagi.')
  const p = await ok<Profil | null>(
    supabase.from('profiles').select('id,nama,role,username,spbu_id,nelayan_id,aktif').eq('id', data.user.id).maybeSingle(),
  )
  if (!p || !p.aktif) throw new Error('Akun tidak aktif atau belum punya profil.')
  return p
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profil, setProfil] = useState<Profil | null>(() => {
    const s = bacaSesi()
    return s && !kedaluwarsa(s) ? s.profil : null
  })
  const [memuat, setMemuat] = useState(false)
  const [pesan, setPesan] = useState(() => {
    const s = bacaSesi()
    return s && kedaluwarsa(s) ? 'Lebih dari 7 hari tanpa sinkron. Sambungkan internet lalu masuk lagi.' : ''
  })

  const keluar = useCallback(async () => {
    hapusSesi()
    // Antrean yang belum terkirim sengaja dipertahankan
    await dbLokal.master.clear()
    setProfil(null)
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
  }, [])

  // Saat online, pastikan sesi dan status akun masih sah
  useEffect(() => {
    const periksa = async () => {
      const s = bacaSesi()
      if (!s) return
      // Lewat 7 hari tanpa sinkron: harus login ulang, tidak dipulihkan otomatis
      if (kedaluwarsa(s)) {
        setProfil(null)
        setPesan('Lebih dari 7 hari tanpa sinkron. Sambungkan internet lalu masuk lagi.')
        return
      }
      if (!navigator.onLine) return
      try {
        const { data, error } = await supabase.auth.getSession()
        if (error) return
        if (!data.session) return void keluar()
        const p = await ambilProfil()
        simpanSesi(p)
        setProfil(p)
      } catch (e) {
        if (/tidak aktif/.test((e as Error).message)) await keluar()
      }
    }
    void periksa()
    window.addEventListener('online', periksa)
    const t = setInterval(periksa, 3600_000)
    return () => { window.removeEventListener('online', periksa); clearInterval(t) }
  }, [keluar])

  async function selesai() {
    const p = await ambilProfil()
    const lama = bacaSesi()
    if (lama && lama.profil.id !== p.id) await dbLokal.master.clear()
    simpanSesi(p)
    setPesan('')
    setProfil(p)
    return p
  }

  async function bungkus(fn: () => Promise<Profil>) {
    if (!navigator.onLine) throw new Error('Login pertama harus online.')
    setMemuat(true)
    try { return await fn() } finally { setMemuat(false) }
  }

  const masukEmail = (email: string, password: string) =>
    bungkus(async () => {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new Error('Email atau password salah.')
      return selesai()
    })

  /** Tukar PIN atau kartu dengan sesi lewat Edge Function */
  const lewatFungsi = (fungsi: string, body: Record<string, string>) =>
    bungkus(async () => {
      const { data, error } = await supabase.functions.invoke(fungsi, { body })
      if (error) {
        const isi = await (error as any).context?.json?.().catch(() => null)
        throw new Error(isi?.pesan ?? 'Gagal masuk. Periksa koneksi dan coba lagi.')
      }
      const s = await supabase.auth.setSession(data)
      if (s.error) throw new Error(s.error.message)
      return selesai()
    })
  const masukPin = (username: string, pin: string) => lewatFungsi('login-pin', { username, pin })
  const masukKartu = (token: string) => lewatFungsi('masuk-kartu', { token })

  return <AuthCtx.Provider value={{ profil, memuat, pesan, masukEmail, masukPin, masukKartu, keluar }}>{children}</AuthCtx.Provider>
}
