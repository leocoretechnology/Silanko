-- Kartu Masuk nelayan (login dengan memindai QR) dan kelola akses oleh fasilitator.
-- Semua fungsi di sini hanya untuk Edge Function (service_role).

create table app.kartu_masuk (
  nelayan_id uuid primary key references public.nelayan(id) on delete cascade,
  token_hash text not null unique, -- kode asli hanya ada di kartu cetak
  dibuat_oleh uuid not null,
  dibuat_at timestamptz not null default now()
);
alter table app.kartu_masuk enable row level security;

-- Periksa hak lalu kembalikan keadaan akses seorang nelayan.
-- Boleh: super admin, atau fasilitator untuk nelayan di kampung dampingannya.
create function public.layanan_akses_nelayan(p_pengelola uuid, p_nelayan uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_peran role_pengguna;
  n record;
  a record;
begin
  select role into v_peran from profiles where id = p_pengelola and aktif;
  select x.id, x.kode_nelayan, x.nama, x.kampung_id, x.is_dummy, k.nama as kampung into n
    from nelayan x left join kampung k on k.id = x.kampung_id where x.id = p_nelayan;
  if n.id is null or not coalesce(
       v_peran = 'super_admin'
       or (v_peran = 'fasilitator' and exists (
             select 1 from fasilitator_kampung f where f.fasilitator_id = p_pengelola and f.kampung_id = n.kampung_id)),
     false) then
    raise exception 'Tidak berhak mengelola akses nelayan ini' using errcode = '42501';
  end if;
  select id, username, aktif into a from profiles
    where nelayan_id = p_nelayan and role = 'nelayan' order by aktif desc limit 1;
  return jsonb_build_object(
    'kode_nelayan', n.kode_nelayan, 'nama', n.nama, 'kampung', n.kampung, 'is_dummy', n.is_dummy,
    'user_id', a.id, 'username', a.username, 'aktif', a.aktif,
    'kartu_dibuat_at', (select dibuat_at from app.kartu_masuk where nelayan_id = p_nelayan));
end $$;

-- Buat (atau ganti) kartu. Mengembalikan kode rahasia sekali saja; kartu lama langsung tidak berlaku.
create function public.layanan_buat_kartu(p_pengelola uuid, p_nelayan uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v jsonb := public.layanan_akses_nelayan(p_pengelola, p_nelayan);
  v_token text := encode(gen_random_bytes(32), 'hex');
begin
  if (v->>'aktif')::boolean is not true then
    raise exception 'Akun nelayan belum ada atau nonaktif' using errcode = '42501';
  end if;
  insert into app.kartu_masuk (nelayan_id, token_hash, dibuat_oleh)
  values (p_nelayan, encode(digest(v_token, 'sha256'), 'hex'), p_pengelola)
  on conflict (nelayan_id) do update
    set token_hash = excluded.token_hash, dibuat_oleh = excluded.dibuat_oleh, dibuat_at = now();
  insert into audit_log (user_id, aksi, tabel, record_id, data_baru)
  values (p_pengelola, 'update', 'kartu_masuk', p_nelayan, jsonb_build_object('kejadian', 'kartu dibuat'));
  return v_token;
end $$;

create function public.layanan_cabut_kartu(p_pengelola uuid, p_nelayan uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.layanan_akses_nelayan(p_pengelola, p_nelayan);
  delete from app.kartu_masuk where nelayan_id = p_nelayan;
  insert into audit_log (user_id, aksi, tabel, record_id, data_baru)
  values (p_pengelola, 'delete', 'kartu_masuk', p_nelayan, jsonb_build_object('kejadian', 'kartu dibatalkan'));
end $$;

create function public.layanan_catat_reset_pin(p_pengelola uuid, p_nelayan uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.layanan_akses_nelayan(p_pengelola, p_nelayan);
  insert into audit_log (user_id, aksi, tabel, record_id, data_baru)
  values (p_pengelola, 'update', 'profiles', p_nelayan, jsonb_build_object('kejadian', 'PIN nelayan direset'));
end $$;

-- Tukar kode kartu dengan username akun nelayan yang aktif; null bila tidak berlaku.
create function public.layanan_masuk_kartu(p_token text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare a record;
begin
  select p.id, p.username, p.nelayan_id into a
    from app.kartu_masuk k join profiles p on p.nelayan_id = k.nelayan_id and p.role = 'nelayan' and p.aktif
    where k.token_hash = encode(digest(p_token, 'sha256'), 'hex') limit 1;
  if a.id is null then return null; end if;
  insert into audit_log (user_id, aksi, tabel, record_id) values (a.id, 'login', 'kartu_masuk', a.nelayan_id);
  return a.username;
end $$;

revoke all on function public.layanan_akses_nelayan(uuid, uuid), public.layanan_buat_kartu(uuid, uuid),
  public.layanan_cabut_kartu(uuid, uuid), public.layanan_catat_reset_pin(uuid, uuid),
  public.layanan_masuk_kartu(text) from public, anon, authenticated;
grant execute on function public.layanan_akses_nelayan(uuid, uuid), public.layanan_buat_kartu(uuid, uuid),
  public.layanan_cabut_kartu(uuid, uuid), public.layanan_catat_reset_pin(uuid, uuid),
  public.layanan_masuk_kartu(text) to service_role;
