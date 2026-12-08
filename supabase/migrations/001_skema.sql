-- SILANKO 001: enum, tabel, constraint, index
create extension if not exists pgcrypto;

create schema if not exists app; -- fungsi internal, tidak diekspos ke API

-- ============ ENUM ============
create type role_pengguna as enum ('super_admin','admin_dinas','pengelola_spbu','petugas_spbu','fasilitator','nelayan');
create type status_verifikasi as enum ('menunggu','terverifikasi','perlu_cek','ditolak');
create type jenis_bbm as enum ('pertalite','solar');
create type satuan_periode as enum ('per_minggu','per_bulan');
create type status_surat as enum ('aktif','dicabut','kedaluwarsa');
create type grade_ikan as enum ('A','B','C');
create type metode_bayar_bbm as enum ('tunai','potong_hasil_ikan','bon');
create type metode_bayar_ikan as enum ('tunai','potong_bon','transfer');
create type metode_bayar_barang as enum ('tunai','bon');
create type status_validasi as enum ('valid','ditolak','override');
create type status_rencana as enum ('rencana','berangkat','kembali','batal');
create type jenis_temuan as enum ('nik_ganda','nama_ganda_beda_nik','nik_luar_wilayah','kuota_terlampaui','surat_kedaluwarsa','transaksi_mencurigakan');
create type status_temuan as enum ('terbuka','selesai','diabaikan');

-- ============ MASTER ============
create table kampung (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique,
  distrik text not null default '(perlu konfirmasi)',
  kabupaten text not null default 'Mimika',
  lat numeric,
  lng numeric
);

create table spbu (
  id uuid primary key default gen_random_uuid(),
  kode_penyalur text not null unique,
  nama text not null,
  kampung_id uuid references kampung(id),
  alamat text,
  aktif boolean not null default true
);

create sequence kode_nelayan_seq;

create table nelayan (
  id uuid primary key default gen_random_uuid(),
  kode_nelayan text not null unique default ('NLY-' || lpad(nextval('kode_nelayan_seq')::text, 4, '0')),
  nama text not null check (length(trim(nama)) > 0),
  nik_hash text not null unique,
  nik_last4 text not null check (nik_last4 ~ '^[0-9]{4}$'),
  jenis_kelamin text check (jenis_kelamin in ('L','P')),
  kampung_id uuid references kampung(id),
  alamat text,
  no_hp text,
  kelompok_nelayan text,
  status_verifikasi status_verifikasi not null default 'menunggu',
  catatan_verifikasi text,
  aktif boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_dummy boolean not null default false
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama text not null,
  role role_pengguna not null,
  username text unique,
  no_hp text,
  spbu_id uuid references spbu(id),
  nelayan_id uuid references nelayan(id) on delete set null,
  aktif boolean not null default true,
  last_sync_at timestamptz,
  is_dummy boolean not null default false,
  check (role not in ('pengelola_spbu','petugas_spbu') or spbu_id is not null)
);

create table kapal (
  id uuid primary key default gen_random_uuid(),
  nelayan_id uuid not null references nelayan(id),
  nama_kapal text not null,
  ukuran_gt numeric not null check (ukuran_gt > 0 and ukuran_gt < 2),
  mesin_pk integer not null check (mesin_pk > 0),
  jumlah_mesin integer not null default 1 check (jumlah_mesin > 0),
  jenis_bbm jenis_bbm not null default 'pertalite',
  jumlah_abk integer not null default 4 check (jumlah_abk >= 0),
  aktif boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_dummy boolean not null default false
);

create table surat_rekomendasi (
  id uuid primary key default gen_random_uuid(),
  nomor_surat text not null unique,
  nelayan_id uuid not null references nelayan(id),
  kapal_id uuid references kapal(id),
  spbu_id uuid not null references spbu(id),
  jenis_bbm jenis_bbm not null,
  sektor text not null default 'Perikanan' check (sektor in ('Perikanan','Transportasi Air')),
  sub_sektor text,
  alokasi_liter numeric not null check (alokasi_liter > 0),
  satuan_periode satuan_periode not null,
  jumlah_periode integer not null check (jumlah_periode > 0),
  total_alokasi_liter numeric generated always as (alokasi_liter * jumlah_periode) stored,
  tanggal_terbit date not null default ((now() at time zone 'Asia/Jayapura')::date),
  berlaku_mulai date not null,
  berlaku_sampai date not null,
  status status_surat not null default 'aktif',
  alasan_pencabutan text,
  diterbitkan_oleh uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_dummy boolean not null default false,
  check (berlaku_sampai >= berlaku_mulai),
  check (status <> 'dicabut' or length(trim(coalesce(alasan_pencabutan,''))) > 0)
);

create table fasilitator_kampung (
  fasilitator_id uuid not null references profiles(id) on delete cascade,
  kampung_id uuid not null references kampung(id) on delete cascade,
  primary key (fasilitator_id, kampung_id)
);

create table agregat_kampung (
  id uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references kampung(id),
  mesin_pk integer not null,
  jumlah_nelayan integer not null check (jumlah_nelayan >= 0),
  sumber text not null,
  tahun integer not null,
  unique (kampung_id, mesin_pk, tahun)
);

create table harga_ikan (
  id uuid primary key default gen_random_uuid(),
  spbu_id uuid not null references spbu(id),
  jenis_ikan text not null,
  grade grade_ikan not null,
  harga_per_kg numeric not null check (harga_per_kg > 0),
  berlaku_mulai timestamptz not null default now()
);

create table harga_bbm (
  id uuid primary key default gen_random_uuid(),
  spbu_id uuid not null references spbu(id),
  jenis_bbm jenis_bbm not null,
  harga_per_liter numeric not null check (harga_per_liter > 0),
  berlaku_mulai timestamptz not null default now()
);

create table barang_perbekalan (
  id uuid primary key default gen_random_uuid(),
  spbu_id uuid not null references spbu(id),
  nama text not null,
  satuan text not null,
  harga_jual numeric not null check (harga_jual >= 0),
  stok numeric not null default 0 check (stok >= 0),
  aktif boolean not null default true,
  unique (spbu_id, nama)
);

create table produk_olahan (
  id uuid primary key default gen_random_uuid(),
  spbu_id uuid not null references spbu(id),
  nama text not null,
  satuan text not null default 'kg',
  harga_jual numeric not null check (harga_jual >= 0),
  stok_kg numeric not null default 0 check (stok_kg >= 0),
  unique (spbu_id, nama)
);

-- ============ TRANSAKSI ============
create table penerimaan_bbm (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid not null unique default gen_random_uuid(),
  spbu_id uuid not null references spbu(id),
  tanggal date not null,
  jenis_bbm jenis_bbm not null,
  liter numeric(10,2) not null check (liter > 0),
  no_do text,
  catatan text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz,
  is_dummy boolean not null default false,
  deleted_at timestamptz,
  alasan_hapus text
);

create table rencana_melaut (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid not null unique default gen_random_uuid(),
  nelayan_id uuid not null references nelayan(id),
  kapal_id uuid references kapal(id),
  tanggal_berangkat date not null,
  estimasi_hari integer not null default 1 check (estimasi_hari > 0),
  estimasi_bbm_liter numeric check (estimasi_bbm_liter >= 0),
  estimasi_biaya_perbekalan numeric check (estimasi_biaya_perbekalan >= 0),
  status status_rencana not null default 'rencana',
  dibuat_oleh_role role_pengguna,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz,
  is_dummy boolean not null default false,
  deleted_at timestamptz,
  alasan_hapus text
);

create table transaksi_bbm (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid not null unique default gen_random_uuid(),
  spbu_id uuid not null references spbu(id),
  surat_rekomendasi_id uuid not null references surat_rekomendasi(id),
  nelayan_id uuid not null references nelayan(id),
  kapal_id uuid not null references kapal(id),
  waktu_transaksi timestamptz not null default now(),
  jenis_bbm jenis_bbm not null,
  liter numeric(8,2) not null check (liter > 0),
  harga_per_liter numeric not null default 0,
  total_rp numeric not null default 0,
  metode_bayar metode_bayar_bbm not null default 'tunai',
  status_validasi status_validasi not null default 'valid',
  alasan_override text,
  rencana_melaut_id uuid references rencana_melaut(id),
  foto_bukti_url text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz,
  is_dummy boolean not null default false,
  deleted_at timestamptz,
  alasan_hapus text,
  check (status_validasi <> 'override' or length(trim(coalesce(alasan_override,''))) > 0)
);

create table pembelian_ikan (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid not null unique default gen_random_uuid(),
  spbu_id uuid not null references spbu(id),
  nelayan_id uuid not null references nelayan(id),
  kapal_id uuid references kapal(id),
  rencana_melaut_id uuid references rencana_melaut(id),
  waktu_transaksi timestamptz not null default now(),
  total_kg numeric not null default 0,
  total_rp numeric not null default 0,
  metode_bayar metode_bayar_ikan not null default 'tunai',
  potongan_bon_rp numeric not null default 0 check (potongan_bon_rp >= 0),
  dibayar_rp numeric not null default 0,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz,
  is_dummy boolean not null default false,
  deleted_at timestamptz,
  alasan_hapus text
);

create table pembelian_ikan_detail (
  id uuid primary key default gen_random_uuid(),
  pembelian_ikan_id uuid not null references pembelian_ikan(id) on delete cascade,
  jenis_ikan text not null,
  grade grade_ikan not null,
  berat_kg numeric not null check (berat_kg > 0),
  harga_per_kg numeric not null check (harga_per_kg > 0),
  alasan_harga text,
  subtotal_rp numeric not null default 0
);

create table transaksi_perbekalan (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid not null unique default gen_random_uuid(),
  spbu_id uuid not null references spbu(id),
  nelayan_id uuid not null references nelayan(id),
  rencana_melaut_id uuid references rencana_melaut(id),
  waktu_transaksi timestamptz not null default now(),
  total_rp numeric not null default 0,
  metode_bayar metode_bayar_barang not null default 'tunai',
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz,
  is_dummy boolean not null default false,
  deleted_at timestamptz,
  alasan_hapus text
);

create table transaksi_perbekalan_detail (
  id uuid primary key default gen_random_uuid(),
  transaksi_perbekalan_id uuid not null references transaksi_perbekalan(id) on delete cascade,
  barang_id uuid not null references barang_perbekalan(id),
  qty numeric not null check (qty > 0),
  harga_satuan numeric not null default 0,
  subtotal_rp numeric not null default 0
);

create table produksi_olahan (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid not null unique default gen_random_uuid(),
  spbu_id uuid not null references spbu(id),
  tanggal date not null,
  bahan_kg numeric not null check (bahan_kg > 0),
  produk_olahan_id uuid not null references produk_olahan(id),
  hasil_kg numeric not null check (hasil_kg > 0),
  rendemen_persen numeric generated always as (round(hasil_kg / bahan_kg * 100, 2)) stored,
  catatan text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz,
  is_dummy boolean not null default false,
  deleted_at timestamptz,
  alasan_hapus text,
  check (hasil_kg <= bahan_kg)
);

create table penjualan_olahan (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid not null unique default gen_random_uuid(),
  spbu_id uuid not null references spbu(id),
  tanggal date not null,
  pembeli_nama text not null,
  tujuan_kota text not null default 'Timika',
  produk_olahan_id uuid not null references produk_olahan(id),
  qty_kg numeric not null check (qty_kg > 0),
  harga_per_kg numeric not null check (harga_per_kg >= 0),
  total_rp numeric not null default 0,
  biaya_kirim_rp numeric not null default 0 check (biaya_kirim_rp >= 0),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz,
  is_dummy boolean not null default false,
  deleted_at timestamptz,
  alasan_hapus text
);

create table bon_nelayan (
  id uuid primary key default gen_random_uuid(),
  nelayan_id uuid not null references nelayan(id),
  spbu_id uuid not null references spbu(id),
  sumber_tabel text not null,
  sumber_id uuid not null,
  debit_rp numeric not null default 0 check (debit_rp >= 0),
  kredit_rp numeric not null default 0 check (kredit_rp >= 0),
  waktu timestamptz not null default now(),
  is_dummy boolean not null default false,
  unique (sumber_tabel, sumber_id)
);

-- ============ VERIFIKASI & AUDIT ============
create table temuan_verifikasi (
  id uuid primary key default gen_random_uuid(),
  jenis jenis_temuan not null,
  nelayan_id uuid references nelayan(id) on delete cascade,
  surat_rekomendasi_id uuid references surat_rekomendasi(id) on delete cascade,
  transaksi_bbm_id uuid references transaksi_bbm(id) on delete cascade,
  deskripsi text not null,
  status status_temuan not null default 'terbuka',
  ditangani_oleh uuid references profiles(id) on delete set null,
  ditangani_at timestamptz,
  catatan text,
  created_at timestamptz not null default now(),
  is_dummy boolean not null default false
);

create table audit_log (
  id bigint generated always as identity primary key,
  user_id uuid,
  aksi text not null check (aksi in ('insert','update','delete','login','override','import')),
  tabel text not null,
  record_id uuid,
  data_lama jsonb,
  data_baru jsonb,
  waktu timestamptz not null default now()
);

create table import_batch (
  id uuid primary key default gen_random_uuid(),
  jenis text not null check (jenis in ('surat_rekomendasi','nelayan_kampung')),
  nama_file text not null,
  jumlah_baris integer not null,
  jumlah_berhasil integer not null,
  jumlah_gagal integer not null,
  log_error jsonb not null default '[]',
  diimpor_oleh uuid references profiles(id) on delete set null,
  waktu timestamptz not null default now()
);

-- Tambahan di luar spesifikasi: antrean "Perlu tindakan" (konflik/penolakan saat sinkron)
create table sync_masalah (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid not null unique,
  spbu_id uuid references spbu(id),
  tipe text not null,
  status text not null check (status in ('conflict','rejected','disetujui','ditolak')),
  alasan text not null,
  payload jsonb not null, -- tidak pernah berisi NIK
  diajukan_oleh uuid,
  diajukan_at timestamptz not null default now(),
  ditangani_oleh uuid,
  ditangani_at timestamptz,
  catatan text,
  is_dummy boolean not null default false
);

-- Penguncian PIN (hanya diakses service role)
create table app.percobaan_login (
  username text primary key,
  gagal integer not null default 0,
  terkunci_sampai timestamptz
);

-- ============ INDEX ============
create index on nelayan (kampung_id);
create index on nelayan (lower(trim(nama)));
create index on kapal (nelayan_id);
create index on surat_rekomendasi (nelayan_id);
create index on surat_rekomendasi (spbu_id, status);
create index on transaksi_bbm (surat_rekomendasi_id, waktu_transaksi);
create index on transaksi_bbm (spbu_id, waktu_transaksi);
create index on transaksi_bbm (nelayan_id, waktu_transaksi);
create index on pembelian_ikan (spbu_id, waktu_transaksi);
create index on pembelian_ikan (nelayan_id, waktu_transaksi);
create index on pembelian_ikan_detail (pembelian_ikan_id);
create index on transaksi_perbekalan (spbu_id, waktu_transaksi);
create index on transaksi_perbekalan (nelayan_id, waktu_transaksi);
create index on transaksi_perbekalan_detail (transaksi_perbekalan_id);
create index on bon_nelayan (nelayan_id, spbu_id);
create index on temuan_verifikasi (status, jenis);
create index on audit_log (waktu desc);
create index on harga_ikan (spbu_id, jenis_ikan, grade, berlaku_mulai desc);
create index on harga_bbm (spbu_id, jenis_bbm, berlaku_mulai desc);
