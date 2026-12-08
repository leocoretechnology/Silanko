import { supabase } from './supabase'

/** Panggil Edge Function kelola-user dan lempar pesan galatnya */
export async function panggilKelola(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('kelola-user', { body })
  if (error) {
    const isi = await (error as any).context?.json?.().catch(() => null)
    throw new Error(isi?.pesan ?? error.message)
  }
  return data
}
