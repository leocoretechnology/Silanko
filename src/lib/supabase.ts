import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const terkonfigurasi = Boolean(url && anon)
export const supabase = createClient(url || 'http://localhost:54321', anon || 'belum-diatur')

/** Lempar galat Supabase sebagai Error biasa */
export async function ok<T = any>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return data as T
}

/** Ambil semua baris (PostgREST membatasi 1000 per permintaan) */
export async function semua<T = any>(buat: () => any): Promise<T[]> {
  const hasil: T[] = []
  for (let dari = 0; ; dari += 1000) {
    const bagian = await ok<T[]>(buat().range(dari, dari + 999))
    hasil.push(...bagian)
    if (bagian.length < 1000) return hasil
  }
}
