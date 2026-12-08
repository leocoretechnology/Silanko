export type Role = 'super_admin' | 'admin_dinas' | 'pengelola_spbu' | 'petugas_spbu' | 'fasilitator' | 'nelayan'

export interface Profil {
  id: string
  nama: string
  role: Role
  username: string | null
  spbu_id: string | null
  nelayan_id: string | null
  aktif: boolean
}

export const NAMA_ROLE: Record<Role, string> = {
  super_admin: 'Super Admin',
  admin_dinas: 'Admin Dinas',
  pengelola_spbu: 'Pengelola SPBU',
  petugas_spbu: 'Petugas SPBU',
  fasilitator: 'Fasilitator',
  nelayan: 'Nelayan',
}

export const BERANDA: Record<Role, string> = {
  super_admin: '/admin',
  admin_dinas: '/dinas',
  pengelola_spbu: '/spbu',
  petugas_spbu: '/petugas',
  fasilitator: '/fasilitator',
  nelayan: '/saya',
}
