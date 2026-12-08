-- SILANKO 004: view dashboard, Row Level Security, hak akses

-- ============ VIEW (security_invoker: mengikuti RLS pemanggil) ============
create view v_kuota_bbm with (security_invoker = true) as
select s.id as surat_id, s.nomor_surat, s.nelayan_id, s.kapal_id, s.spbu_id, s.jenis_bbm, s.status,
  s.satuan_periode, s.alokasi_liter, s.total_alokasi_liter, s.tanggal_terbit, s.berlaku_mulai, s.berlaku_sampai,
  t.terpakai as terpakai_liter,
  greatest(0, s.total_alokasi_liter - t.terpakai) as sisa_liter,
  round(t.terpakai / s.total_alokasi_liter * 100, 1) as persen_terpakai,
  app.awal_periode(s.satuan_periode, now()) as periode_mulai,
  app.terpakai_periode(s.id, now()) as terpakai_periode_ini,
  app.sisa_periode(s.id, now()) as kuota_periode_ini,
  s.is_dummy
from surat_rekomendasi s
cross join lateral (select app.terpakai_total(s.id) as terpakai) t
where s.status = 'aktif';

create view v_ringkasan_nelayan with (security_invoker = true) as
with g as (
  select nelayan_id, date_trunc('month', waktu_transaksi at time zone 'Asia/Jayapura')::date as bulan,
    liter as liter_bbm, total_rp as biaya_bbm, 0::numeric as kg_ikan, 0::numeric as pendapatan_ikan,
    0::numeric as belanja_perbekalan, 0 as trip
  from transaksi_bbm where deleted_at is null and status_validasi <> 'ditolak'
  union all
  select nelayan_id, date_trunc('month', waktu_transaksi at time zone 'Asia/Jayapura')::date,
    0, 0, total_kg, total_rp, 0, 0 from pembelian_ikan where deleted_at is null
  union all
  select nelayan_id, date_trunc('month', waktu_transaksi at time zone 'Asia/Jayapura')::date,
    0, 0, 0, 0, total_rp, 0 from transaksi_perbekalan where deleted_at is null
  union all
  select nelayan_id, date_trunc('month', tanggal_berangkat)::date,
    0, 0, 0, 0, 0, 1 from rencana_melaut where deleted_at is null and status <> 'batal'
)
select g.nelayan_id, g.bulan,
  sum(liter_bbm) as liter_bbm, sum(biaya_bbm) as biaya_bbm, sum(kg_ikan) as kg_ikan,
  sum(pendapatan_ikan) as pendapatan_ikan, sum(belanja_perbekalan) as belanja_perbekalan,
  coalesce((select sum(debit_rp - kredit_rp) from bon_nelayan b where b.nelayan_id = g.nelayan_id), 0) as saldo_bon,
  sum(trip)::int as jumlah_trip,
  sum(pendapatan_ikan) - sum(biaya_bbm) - sum(belanja_perbekalan) as estimasi_margin
from g group by g.nelayan_id, g.bulan;

create view v_saldo_bon with (security_invoker = true) as
select nelayan_id, spbu_id, sum(debit_rp - kredit_rp) as saldo_rp
from bon_nelayan group by nelayan_id, spbu_id;

create view v_stok_bbm with (security_invoker = true) as
select s.id as spbu_id, j.jenis_bbm, app.stok_bbm(s.id, j.jenis_bbm) as stok_liter
from spbu s cross join (select unnest(enum_range(null::jenis_bbm)) as jenis_bbm) j;

create view v_alokasi_realisasi_bulanan with (security_invoker = true) as
with alokasi as (
  select date_trunc('month', s.berlaku_mulai + case when s.satuan_periode = 'per_minggu'
           then make_interval(weeks => i) else make_interval(months => i) end)::date as bulan,
         sum(s.alokasi_liter) as liter
  from surat_rekomendasi s cross join lateral generate_series(0, s.jumlah_periode - 1) i
  where s.status <> 'dicabut' group by 1
), realisasi as (
  select date_trunc('month', waktu_transaksi at time zone 'Asia/Jayapura')::date as bulan, sum(liter) as liter
  from transaksi_bbm where deleted_at is null and status_validasi <> 'ditolak' group by 1
)
select coalesce(a.bulan, r.bulan) as bulan, coalesce(a.liter, 0) as alokasi_liter, coalesce(r.liter, 0) as realisasi_liter
from alokasi a full join realisasi r on r.bulan = a.bulan;

-- ============ STATISTIK PUBLIK (satu-satunya yang bisa dibaca anon) ============
-- Sengaja memakai hak pemilik view: hanya agregat, tanpa nama/NIK/kode. Kelompok < 3 nelayan disembunyikan.
create view v_statistik_publik as
with agg as (
  select k.nama as kampung, a.mesin_pk, a.jumlah_nelayan, a.tahun, a.sumber
  from agregat_kampung a join kampung k on k.id = a.kampung_id
), bbm as (
  select date_trunc('month', waktu_transaksi at time zone 'Asia/Jayapura')::date as bulan,
    count(distinct nelayan_id) as n, sum(liter) as total, bool_or(is_dummy) as dummy
  from transaksi_bbm where deleted_at is null and status_validasi <> 'ditolak' group by 1
), ikan as (
  select date_trunc('month', waktu_transaksi at time zone 'Asia/Jayapura')::date as bulan,
    count(distinct nelayan_id) as n, sum(total_kg) as total, bool_or(is_dummy) as dummy
  from pembelian_ikan where deleted_at is null group by 1
)
select 'nelayan_kampung'::text as kategori, kampung, null::date as bulan, null::int as mesin_pk,
  case when sum(jumlah_nelayan) >= 3 then sum(jumlah_nelayan)::numeric end as jumlah_nelayan,
  case when sum(jumlah_nelayan) >= 3 then round(sum(jumlah_nelayan) / 4.0) end as estimasi_kapal,
  null::numeric as total, sum(jumlah_nelayan) < 3 as disembunyikan, false as is_dummy
from agg group by kampung
union all
select 'mesin', null, null, mesin_pk,
  case when sum(jumlah_nelayan) >= 3 then sum(jumlah_nelayan)::numeric end,
  case when sum(jumlah_nelayan) >= 3 then round(sum(jumlah_nelayan) / 4.0) end,
  null, sum(jumlah_nelayan) < 3, false
from agg group by mesin_pk
union all
select 'bbm_bulan', null, bulan, null, case when n >= 3 then n::numeric end, null,
  case when n >= 3 then total end, n < 3, dummy from bbm
union all
select 'ikan_bulan', null, bulan, null, case when n >= 3 then n::numeric end, null,
  case when n >= 3 then total end, n < 3, dummy from ikan;

create function public.ada_data_dummy() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from nelayan where is_dummy)
      or exists (select 1 from transaksi_bbm where is_dummy)
      or exists (select 1 from pembelian_ikan where is_dummy)
      or exists (select 1 from transaksi_perbekalan where is_dummy)
      or exists (select 1 from penjualan_olahan where is_dummy)
$$;
grant execute on function public.ada_data_dummy() to anon, authenticated;

-- ============ HAK AKSES DASAR ============
grant usage on schema app to anon, authenticated, service_role;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on v_kuota_bbm, v_ringkasan_nelayan, v_saldo_bon, v_stok_bbm,
  v_alokasi_realisasi_bulanan, v_statistik_publik from authenticated;
grant select on v_statistik_publik to anon;
grant usage on sequence kode_nelayan_seq to authenticated, service_role;

-- NIK hash tidak pernah keluar; baris nelayan baru hanya lewat RPC simpan_nelayan
revoke select, insert, update, delete on nelayan from authenticated;
grant select (id, kode_nelayan, nama, nik_last4, jenis_kelamin, kampung_id, alamat, no_hp, kelompok_nelayan,
  status_verifikasi, catatan_verifikasi, aktif, created_by, created_at, updated_at, is_dummy) on nelayan to authenticated;
grant update (nama, jenis_kelamin, kampung_id, alamat, no_hp, kelompok_nelayan, status_verifikasi,
  catatan_verifikasi, aktif) on nelayan to authenticated;

-- Tabel yang hanya ditulis trigger/RPC
revoke insert, update, delete on audit_log, bon_nelayan, import_batch, sync_masalah from authenticated;

-- ============ RLS ============
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    if t not in ('audit_log') then
      execute format('create policy super_semua on public.%I for all to authenticated
        using (app.peran() = ''super_admin'') with check (app.peran() = ''super_admin'')', t);
    end if;
  end loop;
end $$;
alter table app.percobaan_login enable row level security;

create policy super_baca on audit_log for select to authenticated using (app.peran() = 'super_admin');

-- profiles
create policy diri on profiles for select to authenticated using (id = auth.uid());
create policy staf_spbu on profiles for select to authenticated
  using (app.peran() = 'pengelola_spbu' and spbu_id = app.spbu_saya());
create policy dinas_baca on profiles for select to authenticated using (app.peran() = 'admin_dinas');

-- referensi umum
create policy baca on kampung for select to authenticated using (app.peran() is not null);
create policy baca on spbu for select to authenticated using (app.peran() is not null);
create policy baca on agregat_kampung for select to authenticated using (app.peran() is not null);
create policy diri on fasilitator_kampung for select to authenticated
  using (fasilitator_id = auth.uid() or app.peran() = 'admin_dinas');

-- admin_dinas: baca semua
do $$
declare t text;
begin
  foreach t in array array['nelayan','kapal','surat_rekomendasi','harga_ikan','harga_bbm','barang_perbekalan',
    'produk_olahan','penerimaan_bbm','transaksi_bbm','rencana_melaut','pembelian_ikan','pembelian_ikan_detail',
    'transaksi_perbekalan','transaksi_perbekalan_detail','produksi_olahan','penjualan_olahan','bon_nelayan',
    'temuan_verifikasi','import_batch'] loop
    execute format('create policy dinas_baca_semua on %I for select to authenticated using (app.peran() = ''admin_dinas'')', t);
  end loop;
end $$;
create policy dinas_ubah on nelayan for update to authenticated
  using (app.peran() = 'admin_dinas') with check (app.peran() = 'admin_dinas');
create policy dinas_tambah on kapal for insert to authenticated with check (app.peran() = 'admin_dinas');
create policy dinas_ubah on kapal for update to authenticated
  using (app.peran() = 'admin_dinas') with check (app.peran() = 'admin_dinas');
create policy dinas_tambah on surat_rekomendasi for insert to authenticated with check (app.peran() = 'admin_dinas');
create policy dinas_ubah on surat_rekomendasi for update to authenticated
  using (app.peran() = 'admin_dinas') with check (app.peran() = 'admin_dinas');
create policy dinas_tambah on temuan_verifikasi for insert to authenticated with check (app.peran() = 'admin_dinas');
create policy dinas_ubah on temuan_verifikasi for update to authenticated
  using (app.peran() = 'admin_dinas') with check (app.peran() = 'admin_dinas');

-- master milik SPBU: staf baca, pengelola kelola
do $$
declare t text;
begin
  foreach t in array array['harga_ikan','harga_bbm','barang_perbekalan','produk_olahan'] loop
    execute format('create policy spbu_baca on %I for select to authenticated
      using (app.peran() in (''petugas_spbu'',''pengelola_spbu'') and spbu_id = app.spbu_saya())', t);
    execute format('create policy pengelola on %I for all to authenticated
      using (app.peran() = ''pengelola_spbu'' and spbu_id = app.spbu_saya())
      with check (app.peran() = ''pengelola_spbu'' and spbu_id = app.spbu_saya())', t);
  end loop;
  foreach t in array array['penerimaan_bbm','produksi_olahan','penjualan_olahan'] loop
    execute format('create policy pengelola on %I for all to authenticated
      using (app.peran() = ''pengelola_spbu'' and spbu_id = app.spbu_saya())
      with check (app.peran() = ''pengelola_spbu'' and spbu_id = app.spbu_saya())', t);
  end loop;
  foreach t in array array['transaksi_bbm','pembelian_ikan','transaksi_perbekalan'] loop
    execute format('create policy pengelola on %I for all to authenticated
      using (app.peran() = ''pengelola_spbu'' and spbu_id = app.spbu_saya())
      with check (app.peran() = ''pengelola_spbu'' and spbu_id = app.spbu_saya())', t);
    execute format('create policy petugas_baca on %I for select to authenticated
      using (app.peran() = ''petugas_spbu'' and spbu_id = app.spbu_saya() and created_by = auth.uid())', t);
    execute format('create policy petugas_tambah on %I for insert to authenticated
      with check (app.peran() = ''petugas_spbu'' and spbu_id = app.spbu_saya())', t);
    execute format('create policy petugas_ubah on %I for update to authenticated
      using (app.peran() = ''petugas_spbu'' and spbu_id = app.spbu_saya() and created_by = auth.uid()
             and app.tgl_wit(created_at) = app.hari_ini())
      with check (spbu_id = app.spbu_saya())', t);
    execute format('create policy fasilitator_baca on %I for select to authenticated
      using (app.peran() = ''fasilitator'' and app.nelayan_dampingan(nelayan_id))', t);
    execute format('create policy nelayan_baca on %I for select to authenticated
      using (nelayan_id = app.nelayan_saya())', t);
  end loop;
end $$;
-- petugas boleh membaca stok masuk (untuk hitung stok), tidak menulis
create policy petugas_baca on penerimaan_bbm for select to authenticated
  using (app.peran() = 'petugas_spbu' and spbu_id = app.spbu_saya());

-- detail mengikuti induknya
create policy baca_induk on pembelian_ikan_detail for select to authenticated
  using (exists (select 1 from pembelian_ikan h where h.id = pembelian_ikan_id));
create policy tambah_induk on pembelian_ikan_detail for insert to authenticated
  with check (exists (select 1 from pembelian_ikan h where h.id = pembelian_ikan_id
    and h.spbu_id = app.spbu_saya()
    and (app.peran() = 'pengelola_spbu' or (app.peran() = 'petugas_spbu' and h.created_by = auth.uid()
         and app.tgl_wit(h.created_at) = app.hari_ini()))));
create policy baca_induk on transaksi_perbekalan_detail for select to authenticated
  using (exists (select 1 from transaksi_perbekalan h where h.id = transaksi_perbekalan_id));
create policy tambah_induk on transaksi_perbekalan_detail for insert to authenticated
  with check (exists (select 1 from transaksi_perbekalan h where h.id = transaksi_perbekalan_id
    and h.spbu_id = app.spbu_saya()
    and (app.peran() = 'pengelola_spbu' or (app.peran() = 'petugas_spbu' and h.created_by = auth.uid()
         and app.tgl_wit(h.created_at) = app.hari_ini()))));

-- nelayan, kapal, surat
create policy spbu_baca on nelayan for select to authenticated
  using (app.peran() in ('petugas_spbu','pengelola_spbu') and app.nelayan_di_spbu(id, app.spbu_saya()));
create policy fasilitator_baca on nelayan for select to authenticated
  using (app.peran() = 'fasilitator' and app.kampung_saya(kampung_id));
create policy fasilitator_ubah on nelayan for update to authenticated
  using (app.peran() = 'fasilitator' and app.kampung_saya(kampung_id))
  with check (app.kampung_saya(kampung_id));
create policy diri on nelayan for select to authenticated using (id = app.nelayan_saya());

create policy spbu_baca on kapal for select to authenticated
  using (app.peran() in ('petugas_spbu','pengelola_spbu') and app.nelayan_di_spbu(nelayan_id, app.spbu_saya()));
create policy fasilitator on kapal for all to authenticated
  using (app.peran() = 'fasilitator' and app.nelayan_dampingan(nelayan_id))
  with check (app.peran() = 'fasilitator' and app.nelayan_dampingan(nelayan_id));
create policy diri on kapal for select to authenticated using (nelayan_id = app.nelayan_saya());

create policy spbu_baca on surat_rekomendasi for select to authenticated
  using (app.peran() in ('petugas_spbu','pengelola_spbu') and spbu_id = app.spbu_saya());
create policy fasilitator_baca on surat_rekomendasi for select to authenticated
  using (app.peran() = 'fasilitator' and app.nelayan_dampingan(nelayan_id));
create policy diri on surat_rekomendasi for select to authenticated using (nelayan_id = app.nelayan_saya());

-- rencana melaut
create policy spbu_baca on rencana_melaut for select to authenticated
  using (app.peran() in ('petugas_spbu','pengelola_spbu') and app.nelayan_di_spbu(nelayan_id, app.spbu_saya()));
create policy fasilitator_baca on rencana_melaut for select to authenticated
  using (app.peran() = 'fasilitator' and app.nelayan_dampingan(nelayan_id));
create policy diri on rencana_melaut for select to authenticated using (nelayan_id = app.nelayan_saya());
create policy pembuat_ubah on rencana_melaut for update to authenticated
  using (created_by = auth.uid() and app.peran() in ('petugas_spbu','pengelola_spbu','fasilitator'))
  with check (created_by = auth.uid());

-- bon
create policy spbu_baca on bon_nelayan for select to authenticated
  using (app.peran() in ('petugas_spbu','pengelola_spbu') and spbu_id = app.spbu_saya());
create policy diri on bon_nelayan for select to authenticated using (nelayan_id = app.nelayan_saya());
create policy fasilitator_baca on bon_nelayan for select to authenticated
  using (app.peran() = 'fasilitator' and app.nelayan_dampingan(nelayan_id));

-- temuan & antrean masalah
create policy pengelola_baca on temuan_verifikasi for select to authenticated
  using (app.peran() = 'pengelola_spbu' and exists (select 1 from transaksi_bbm t
    where t.id = transaksi_bbm_id and t.spbu_id = app.spbu_saya()));
create policy pengelola_baca on sync_masalah for select to authenticated
  using (app.peran() = 'pengelola_spbu' and spbu_id = app.spbu_saya());
create policy pembuat_baca on sync_masalah for select to authenticated using (diajukan_oleh = auth.uid());

-- fungsi app.* dipakai di dalam policy/view; yang sensitif sudah dicabut di 003
grant execute on function app.uid(), app.peran(), app.spbu_saya(), app.nelayan_saya(), app.kampung_saya(uuid),
  app.nelayan_dampingan(uuid), app.nelayan_di_spbu(uuid, uuid), app.tgl_wit(timestamptz), app.hari_ini(),
  app.awal_periode(satuan_periode, timestamptz), app.terpakai_total(uuid, uuid),
  app.terpakai_periode(uuid, timestamptz, uuid), app.sisa_periode(uuid, timestamptz, uuid),
  app.stok_bbm(uuid, jenis_bbm, uuid) to authenticated, service_role;
revoke all on function app.posting_bon(text, uuid, uuid, uuid, numeric, numeric, timestamptz, boolean),
  app.saldo_bon(uuid, uuid) from public;
