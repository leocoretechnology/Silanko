import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

export const cors = {
  // Set secret ALLOWED_ORIGIN ke domain aplikasi saat produksi
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
export const balas = (isi: unknown, status = 200) =>
  new Response(JSON.stringify(isi), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const opsi = { auth: { persistSession: false, autoRefreshToken: false } }
export const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, opsi)
export const anon = (authorization?: string) =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    ...opsi, global: { headers: authorization ? { Authorization: authorization } : {} },
  })
