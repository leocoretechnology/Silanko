-- SILANKO seed. Akun contoh dan data dummy: GANTI password/PIN sebelum dipakai sungguhan.

-- Rahasia (acak) di Supabase Vault
do $$
begin
  if to_regclass('vault.decrypted_secrets') is not null then
    if not exists (select 1 from vault.secrets where name = 'nik_salt') then
      perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'nik_salt');
    end if;
    if not exists (select 1 from vault.secrets where name = 'pin_pepper') then
      perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'pin_pepper');
    end if;
  end if;
end $$;

insert into kampung (nama, distrik) values
  ('Kokonao', 'Mimika Barat'), ('Atuka', '(perlu konfirmasi)'), ('Keakwa', '(perlu konfirmasi)'),
  ('Tiwaka', '(perlu konfirmasi)'), ('Mioko', '(perlu konfirmasi)'), ('Aikawapuka', '(perlu konfirmasi)');

insert into spbu (id, kode_penyalur, nama, kampung_id, alamat)
select '00000000-0000-4000-8000-000000000001', '8699904', 'SPBU Nelayan Kokonao', id, 'Kokonao, Distrik Mimika Barat'
from kampung where nama = 'Kokonao';

-- Data agregat asli dari kelompok. Tahun diisi 2026: perlu konfirmasi.
insert into agregat_kampung (kampung_id, mesin_pk, jumlah_nelayan, sumber, tahun)
select k.id, v.pk, v.jml, 'Data kelompok (Mini Tesis MTI)', 2026
from (values ('Atuka',15,208),('Atuka',40,112),('Keakwa',15,94),('Keakwa',40,50),('Tiwaka',15,110),('Tiwaka',40,59),
             ('Mioko',15,153),('Mioko',40,83),('Aikawapuka',15,34),('Aikawapuka',40,18)) v(kampung, pk, jml)
join kampung k on k.nama = v.kampung;

-- Harga dan barang CONTOH (ubah lewat menu Master)
insert into harga_bbm (spbu_id, jenis_bbm, harga_per_liter, berlaku_mulai) values
  ('00000000-0000-4000-8000-000000000001', 'pertalite', 10000, '2025-01-01'),
  ('00000000-0000-4000-8000-000000000001', 'solar', 6800, '2025-01-01');

insert into harga_ikan (spbu_id, jenis_ikan, grade, harga_per_kg, berlaku_mulai)
select '00000000-0000-4000-8000-000000000001', j.nama, g.grade::grade_ikan, round(j.harga * g.faktor), '2025-01-01'
from (values ('Kakap', 35000), ('Tenggiri', 40000), ('Kerapu', 45000), ('Bawal', 30000)) j(nama, harga)
cross join (values ('A', 1.0), ('B', 0.8), ('C', 0.6)) g(grade, faktor);

insert into barang_perbekalan (spbu_id, nama, satuan, harga_jual, stok) values
  ('00000000-0000-4000-8000-000000000001', 'Beras', 'kg', 18000, 2000),
  ('00000000-0000-4000-8000-000000000001', 'Air minum', 'galon', 25000, 800),
  ('00000000-0000-4000-8000-000000000001', 'Es balok', 'balok', 30000, 1000),
  ('00000000-0000-4000-8000-000000000001', 'Oli mesin 2T', 'liter', 65000, 600),
  ('00000000-0000-4000-8000-000000000001', 'Rokok', 'bungkus', 35000, 800);

insert into produk_olahan (spbu_id, nama, harga_jual) values
  ('00000000-0000-4000-8000-000000000001', 'Fillet', 90000),
  ('00000000-0000-4000-8000-000000000001', 'Kepala ikan', 25000),
  ('00000000-0000-4000-8000-000000000001', 'Ikan giling', 55000);

-- Data dummy: 30 nelayan, 30 surat, 3 bulan transaksi
select app.buat_data_dummy(30, 3);

-- Akun contoh
create function app.seed_user(p_id uuid, p_email text, p_password text, p_nama text, p_role role_pengguna,
  p_username text, p_spbu uuid, p_nelayan uuid) returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token,
    email_change, email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    crypt(p_password, gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (p_id::text, p_id, jsonb_build_object('sub', p_id::text, 'email', p_email), 'email', now(), now(), now());
  insert into public.profiles (id, nama, role, username, spbu_id, nelayan_id)
  values (p_id, p_nama, p_role, p_username, p_spbu, p_nelayan);
end $$;

do $$
declare
  v_spbu uuid := '00000000-0000-4000-8000-000000000001';
  v_nelayan nelayan%rowtype;
  v_fas uuid := '10000000-0000-4000-8000-000000000005';
begin
  select * into v_nelayan from nelayan where is_dummy order by kode_nelayan limit 1;

  perform app.seed_user('10000000-0000-4000-8000-000000000001', 'admin@silanko.test', 'Admin#2026!',
    'Super Admin', 'super_admin', 'superadmin', null, null);
  perform app.seed_user('10000000-0000-4000-8000-000000000002', 'dinas@silanko.test', 'Dinas#2026!',
    'Admin Dinas Perikanan', 'admin_dinas', 'dinas', null, null);
  perform app.seed_user('10000000-0000-4000-8000-000000000003', 'pengelola@silanko.test', 'Spbu#2026!',
    'Pengelola SPBU', 'pengelola_spbu', 'pengelola', v_spbu, null);
  perform app.seed_user('10000000-0000-4000-8000-000000000004', 'petugas1@silanko.local',
    public.layanan_password_pin('petugas1', '123456'), 'Petugas Satu', 'petugas_spbu', 'petugas1', v_spbu, null);
  perform app.seed_user(v_fas, 'fasil1@silanko.local',
    public.layanan_password_pin('fasil1', '234567'), 'Fasilitator Satu', 'fasilitator', 'fasil1', null, null);
  perform app.seed_user('10000000-0000-4000-8000-000000000006', lower(v_nelayan.kode_nelayan) || '@silanko.local',
    public.layanan_password_pin(v_nelayan.kode_nelayan, '345678'), v_nelayan.nama, 'nelayan',
    lower(v_nelayan.kode_nelayan), null, v_nelayan.id);

  update profiles set is_dummy = false where true;
  insert into fasilitator_kampung (fasilitator_id, kampung_id) select v_fas, id from kampung;
end $$;

drop function app.seed_user(uuid, text, text, text, role_pengguna, text, uuid, uuid);
