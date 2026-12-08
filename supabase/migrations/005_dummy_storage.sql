-- SILANKO 005: generator data dummy dan bucket foto bukti

create function app.buat_data_dummy(p_nelayan int default 30, p_bulan int default 3) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_spbu spbu%rowtype;
  v_kampung uuid[];
  v_depan text[] := array['Yohanes','Markus','Petrus','Agustinus','Yakobus','Maria','Paulus','Andreas','Simon','Fransiskus','Yosep','Kornelis'];
  v_belakang text[] := array['Dummy A','Dummy B','Dummy C','Dummy D','Dummy E','Dummy F','Dummy G'];
  v_ikan text[] := array['Kakap','Tenggiri','Kerapu','Bawal'];
  v_n uuid; v_k uuid; v_s uuid; v_r uuid; v_trx uuid;
  v_mulai date := (date_trunc('month', app.hari_ini()) - make_interval(months => p_bulan - 1))::date;
  v_sampai date;
  v_mingguan boolean;
  v_tgl date; v_waktu timestamptz;
  v_liter numeric; v_pk int;
  v_urut int; v_offset int;
  v_barang record; v_produk record;
  r jsonb;
  i int;
begin
  if p_nelayan < 1 or p_nelayan > 500 or p_bulan < 1 or p_bulan > 12 then
    raise exception 'Jumlah nelayan 1-500 dan bulan 1-12' using errcode = 'SL002';
  end if;
  select * into v_spbu from spbu where aktif order by kode_penyalur limit 1;
  select array_agg(id order by nama) into v_kampung from kampung;
  select count(*) into v_offset from nelayan where is_dummy;
  v_sampai := (date_trunc('month', app.hari_ini()) + interval '2 months')::date - 1;

  insert into penerimaan_bbm (spbu_id, tanggal, jenis_bbm, liter, no_do, is_dummy)
  values (v_spbu.id, v_mulai, 'pertalite', p_nelayan * 200 * (p_bulan + 1), 'DO-DUMMY-' || v_offset, true);

  for i in 1..p_nelayan loop
    v_urut := v_offset + i;
    r := app.simpan_nelayan(jsonb_build_object(
      'nik', '9109' || lpad((900000000000 + v_urut + (random()*1000000)::bigint * 1000)::text, 12, '0'),
      'nama', v_depan[1 + (v_urut % array_length(v_depan,1))] || ' ' || v_belakang[1 + (v_urut % array_length(v_belakang,1))] || ' ' || v_urut,
      'jenis_kelamin', case when v_urut % 8 = 0 then 'P' else 'L' end,
      'kampung_id', v_kampung[1 + (v_urut % array_length(v_kampung,1))],
      'alamat', 'Alamat dummy'), true);
    continue when not (r->>'ok')::boolean;
    v_n := (r->>'nelayan_id')::uuid;
    update nelayan set status_verifikasi = 'terverifikasi' where id = v_n;

    v_pk := case when v_urut % 3 = 0 then 40 else 15 end;
    insert into kapal (nelayan_id, nama_kapal, ukuran_gt, mesin_pk, is_dummy)
    values (v_n, 'Kapal Dummy ' || v_urut, 1.5, v_pk, true) returning id into v_k;

    -- 1 dari 6 surat per minggu (30 nelayan = 25 per bulan + 5 per minggu)
    v_mingguan := i % 6 = 0;
    insert into surat_rekomendasi (nomor_surat, nelayan_id, kapal_id, spbu_id, jenis_bbm, sub_sektor, alokasi_liter,
      satuan_periode, jumlah_periode, tanggal_terbit, berlaku_mulai, berlaku_sampai, is_dummy)
    values ('DUMMY/' || lpad(v_urut::text, 4, '0') || '/' || substr(gen_random_uuid()::text, 1, 4), v_n, v_k, v_spbu.id,
      'pertalite', 'Nelayan tangkap', case when v_mingguan then 40 else 150 end,
      case when v_mingguan then 'per_minggu'::satuan_periode else 'per_bulan'::satuan_periode end,
      case when v_mingguan then ceil((v_sampai - v_mulai + 1) / 7.0)::int else p_bulan + 1 end,
      v_mulai, v_mulai, v_sampai, true) returning id into v_s;

    continue when i % 10 = 0; -- sebagian surat sengaja tanpa realisasi

    v_tgl := v_mulai + (i % 7);
    while v_tgl <= app.hari_ini() loop
      v_waktu := (v_tgl + time '07:00' + make_interval(mins => i * 7 % 300)) at time zone 'Asia/Jayapura';
      exit when v_waktu > now();
      v_liter := case when v_mingguan then 20 + floor(random()*15) else 30 + floor(random()*30) end;

      insert into rencana_melaut (nelayan_id, kapal_id, tanggal_berangkat, estimasi_hari, estimasi_bbm_liter,
        estimasi_biaya_perbekalan, status, dibuat_oleh_role, is_dummy)
      values (v_n, v_k, v_tgl, 2, v_liter, 100000,
        case when v_tgl < app.hari_ini() - 2 then 'kembali'::status_rencana else 'berangkat'::status_rencana end,
        'petugas_spbu', true) returning id into v_r;

      if app.sisa_periode(v_s, v_waktu) >= v_liter and app.stok_bbm(v_spbu.id, 'pertalite') >= v_liter then
        insert into transaksi_bbm (spbu_id, surat_rekomendasi_id, nelayan_id, kapal_id, waktu_transaksi, jenis_bbm,
          liter, metode_bayar, rencana_melaut_id, is_dummy)
        values (v_spbu.id, v_s, v_n, v_k, v_waktu, 'pertalite', v_liter,
          case when random() < 0.25 then 'bon'::metode_bayar_bbm else 'tunai'::metode_bayar_bbm end, v_r, true);
      end if;

      select * into v_barang from barang_perbekalan where spbu_id = v_spbu.id and aktif and stok >= 3
        order by random() limit 1;
      if found and random() < 0.6 then
        insert into transaksi_perbekalan (spbu_id, nelayan_id, rencana_melaut_id, waktu_transaksi, metode_bayar, is_dummy)
        values (v_spbu.id, v_n, v_r, v_waktu + interval '10 minutes',
          case when random() < 0.3 then 'bon'::metode_bayar_barang else 'tunai'::metode_bayar_barang end, true)
        returning id into v_trx;
        insert into transaksi_perbekalan_detail (transaksi_perbekalan_id, barang_id, qty)
        values (v_trx, v_barang.id, 1 + floor(random()*2));
      end if;

      if v_waktu + interval '2 days' <= now() then
        insert into pembelian_ikan (spbu_id, nelayan_id, kapal_id, rencana_melaut_id, waktu_transaksi, is_dummy)
        values (v_spbu.id, v_n, v_k, v_r, v_waktu + interval '2 days', true) returning id into v_trx;
        insert into pembelian_ikan_detail (pembelian_ikan_id, jenis_ikan, grade, berat_kg, harga_per_kg)
        select v_trx, h.jenis_ikan, h.grade, 5 + floor(random()*30), h.harga_per_kg
        from (select distinct on (jenis_ikan, grade) jenis_ikan, grade, harga_per_kg from harga_ikan
              where spbu_id = v_spbu.id order by jenis_ikan, grade, berlaku_mulai desc) h
        where h.jenis_ikan = v_ikan[1 + floor(random()*4)::int] and h.grade = 'A';
      end if;

      v_tgl := v_tgl + case when v_mingguan then 7 else 10 + (i % 4) end;
    end loop;
  end loop;

  -- Produksi dan penjualan olahan mingguan
  v_tgl := v_mulai + 5;
  while v_tgl <= app.hari_ini() loop
    for v_produk in select * from produk_olahan where spbu_id = v_spbu.id loop
      insert into produksi_olahan (spbu_id, tanggal, bahan_kg, produk_olahan_id, hasil_kg, is_dummy)
      values (v_spbu.id, v_tgl, 100, v_produk.id, 35 + floor(random()*25), true);
      insert into penjualan_olahan (spbu_id, tanggal, pembeli_nama, produk_olahan_id, qty_kg, harga_per_kg, biaya_kirim_rp, is_dummy)
      values (v_spbu.id, v_tgl + 1, 'Pembeli Dummy Timika', v_produk.id, 25, v_produk.harga_jual, 150000, true);
    end loop;
    v_tgl := v_tgl + 7;
  end loop;

  return jsonb_build_object('nelayan', p_nelayan, 'mulai', v_mulai);
end $$;
revoke all on function app.buat_data_dummy(int, int) from public;

create function public.buat_data_dummy(p_nelayan int default 30, p_bulan int default 3) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if app.peran() is distinct from 'super_admin' then raise exception 'Hanya super admin' using errcode = '42501'; end if;
  return app.buat_data_dummy(p_nelayan, p_bulan);
end $$;

create function public.hapus_data_dummy() returns void language plpgsql security definer set search_path = public as $$
begin
  if app.peran() is distinct from 'super_admin' then raise exception 'Hanya super admin' using errcode = '42501'; end if;
  delete from sync_masalah where is_dummy;
  delete from temuan_verifikasi where is_dummy
    or nelayan_id in (select id from nelayan where is_dummy);
  delete from bon_nelayan where is_dummy;
  delete from transaksi_bbm where is_dummy;
  delete from pembelian_ikan where is_dummy;
  delete from transaksi_perbekalan_detail where transaksi_perbekalan_id in (select id from transaksi_perbekalan where is_dummy);
  delete from transaksi_perbekalan where is_dummy;
  delete from bon_nelayan where is_dummy;
  delete from rencana_melaut where is_dummy;
  delete from penjualan_olahan where is_dummy;
  delete from produksi_olahan where is_dummy;
  delete from penerimaan_bbm where is_dummy;
  delete from surat_rekomendasi where is_dummy;
  delete from kapal where is_dummy;
  delete from nelayan where is_dummy;
end $$;

revoke all on function public.buat_data_dummy(int, int), public.hapus_data_dummy() from public, anon;
grant execute on function public.buat_data_dummy(int, int), public.hapus_data_dummy() to authenticated;

-- Bucket foto bukti (hanya ada di Supabase)
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('bukti', 'bukti', false, 2097152, array['image/jpeg','image/png','image/webp'])
    on conflict (id) do nothing;
    execute $p$create policy bukti_tambah on storage.objects for insert to authenticated
      with check (bucket_id = 'bukti' and app.peran() in ('petugas_spbu','pengelola_spbu')
                  and (storage.foldername(name))[1] = app.spbu_saya()::text)$p$;
    execute $p$create policy bukti_baca on storage.objects for select to authenticated
      using (bucket_id = 'bukti' and (app.peran() in ('super_admin','admin_dinas')
             or (app.peran() in ('petugas_spbu','pengelola_spbu') and (storage.foldername(name))[1] = app.spbu_saya()::text)))$p$;
  end if;
end $$;

-- Rata-rata 3 pengisian terakhir per nelayan (default estimasi BBM rencana melaut)
create function public.rata_bbm_3_trip() returns table (nelayan_id uuid, rata_liter numeric)
language sql stable security definer set search_path = public as $$
  select x.nelayan_id, round(avg(x.liter), 1) from (
    select t.nelayan_id, t.liter, row_number() over (partition by t.nelayan_id order by t.waktu_transaksi desc) as n
    from transaksi_bbm t
    where t.deleted_at is null and t.status_validasi <> 'ditolak'
      and ((app.peran() in ('petugas_spbu','pengelola_spbu') and t.spbu_id = app.spbu_saya())
        or (app.peran() = 'fasilitator' and app.nelayan_dampingan(t.nelayan_id)))
  ) x where x.n <= 3 group by x.nelayan_id
$$;
revoke all on function public.rata_bbm_3_trip() from public, anon;
grant execute on function public.rata_bbm_3_trip() to authenticated;
