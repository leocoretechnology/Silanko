import { createContext, createElement, useContext } from 'react'
import { Outlet } from 'react-router-dom'
import { Keadaan, useData } from '../../components/ui'
import { ok, supabase } from '../../lib/supabase'
import { useProfil } from '../auth/AuthProvider'

const Spbu = createContext('')

/** Menahan halaman SPBU sampai id SPBU diketahui. SPBU milik pengguna; super admin memakai SPBU pertama. */
export function GerbangSpbu() {
  const p = useProfil()
  const d = useData(async () => p.spbu_id ?? (await ok<any[]>(supabase.from('spbu').select('id').order('kode_penyalur').limit(1)))[0]?.id, [p.spbu_id])
  const id: string | undefined = p.spbu_id ?? d.data
  if (!id) return d.memuat || d.galat ? createElement(Keadaan, d) : createElement('p', { className: 'p-4' }, 'Belum ada data SPBU.')
  return createElement(Spbu.Provider, { value: id }, createElement(Outlet))
}

export const useSpbu = (): string => useContext(Spbu)
