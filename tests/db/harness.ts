// Menjalankan migrasi asli di PostgreSQL (PGlite) dengan tiruan skema auth Supabase.
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema extensions; create schema auth;
create table auth.users (instance_id uuid, id uuid primary key, aud text, role text, email text unique,
  encrypted_password text, email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
  created_at timestamptz, updated_at timestamptz, confirmation_token text, recovery_token text,
  email_change text, email_change_token_new text, last_sign_in_at timestamptz);
create table auth.identities (id uuid default gen_random_uuid(), provider_id text, user_id uuid, identity_data jsonb,
  provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public, extensions to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
`

export const AKUN = {
  super: '10000000-0000-4000-8000-000000000001',
  dinas: '10000000-0000-4000-8000-000000000002',
  pengelola: '10000000-0000-4000-8000-000000000003',
  petugas: '10000000-0000-4000-8000-000000000004',
  fasil: '10000000-0000-4000-8000-000000000005',
  nelayan: '10000000-0000-4000-8000-000000000006',
}
export const SPBU = '00000000-0000-4000-8000-000000000001'

export async function buatDb() {
  const db = await PGlite.create({ extensions: { pgcrypto } })
  await db.exec(STUB)
  // Di Supabase pgcrypto ada di skema "extensions"
  await db.exec('create extension pgcrypto schema extensions;')
  await db.exec(`set app.nik_salt = 'salt-uji'; set app.pin_pepper = 'pepper-uji';`)
  const root = join(__dirname, '..', '..', 'supabase')
  for (const f of readdirSync(join(root, 'migrations')).sort()) {
    try {
      await db.exec(readFileSync(join(root, 'migrations', f), 'utf8'))
    } catch (e) {
      throw new Error(`Migrasi ${f}: ${(e as Error).message}`)
    }
  }
  await db.exec(readFileSync(join(root, 'seed.sql'), 'utf8'))
  return db
}

/** Jalankan query sebagai pengguna tertentu, dengan RLS aktif (null = anon). */
export async function sebagai<T = Record<string, any>>(db: PGlite, uid: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${uid ?? ''}', false); set role ${uid ? 'authenticated' : 'anon'};`)
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`)
  }
}
