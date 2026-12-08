// Sesi offline: profil disimpan lokal dan berlaku maksimal 7 hari sejak kontak server terakhir.
import type { Profil } from '../../lib/types'

export const BATAS_OFFLINE_MS = 7 * 24 * 3600_000
const KUNCI = 'silanko.sesi'

export interface Sesi { profil: Profil; terakhirOnline: number }

export const kedaluwarsa = (s: Sesi, sekarang = Date.now()) => sekarang - s.terakhirOnline > BATAS_OFFLINE_MS

export function bacaSesi(): Sesi | null {
  try { return JSON.parse(localStorage.getItem(KUNCI) ?? 'null') } catch { return null }
}
export const simpanSesi = (profil: Profil) => localStorage.setItem(KUNCI, JSON.stringify({ profil, terakhirOnline: Date.now() }))
export const sentuhSesi = () => { const s = bacaSesi(); if (s) simpanSesi(s.profil) }
export const hapusSesi = () => localStorage.removeItem(KUNCI)
