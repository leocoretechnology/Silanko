-- SILANKO 003: RPC (hash NIK, sync_batch, override, impor, layanan PIN)

-- Rahasia dibaca dari Supabase Vault; GUC app.<nama> hanya cadangan untuk pengujian lokal.
create function app.rahasia(p_nama text) returns text language plpgsql stable security definer set search_path = public as $$
declare v text;
begin
  if to_regclass('vault.decrypted_secrets') is not null then
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v using p_nama;
  end if;
  v := coalesce(v, nullif(current_setting('app.' || p_nama, true), ''));
  if v is null then raise exception 'Rahasia "%" belum diatur di Vault', p_nama; end if;
  return v;
end $$;
revoke all on function app.rahasia(text) from public;

create function app.hash_nik(p_nik text) returns text language sql stable security definer set search_path = public as $$
  select encode(sha256(convert_to(p_nik || app.rahasia('nik_salt'), 'UTF8')), 'hex')
$$;
revoke all on function app.hash_nik(text) from public;

-- Inti penyimpanan nelayan (aturan 9-12). NIK asli hanya hidup di memori fungsi ini.
create function app.simpan_nelayan(p jsonb, p_dummy boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := coalesce(nullif(p->>'id','')::uuid, gen_random_uuid());
  v_nik text := regexp_replace(coalesce(p->>'nik',''), '\D', '', 'g');
  v_nama text := trim(coalesce(p->>'nama',''));
  v_kampung uuid := nullif(p->>'kampung_id','')::uuid;
  v_peran role_pengguna := app.peran();
  v_hash text;
  v_lama nelayan%rowtype;
  v_ada nelayan%rowtype;
  v_baru boolean;
  v_luar boolean := false;
  v_status status_verifikasi := 'menunggu';
  v_kode text;
begin
  select * into v_lama from nelayan where id = v_id;
  v_baru := not found;

  if v_peran = 'fasilitator' then
    if v_kampung is null or not app.kampung_saya(v_kampung) or (not v_baru and not app.kampung_saya(v_lama.kampung_id)) then
      raise exception 'Kampung di luar penugasan Anda' using errcode = '42501';
    end if;
  elsif v_peran is not null and v_peran not in ('admin_dinas','super_admin') then
    raise exception 'Tidak berhak menyimpan data nelayan' using errcode = '42501';
  end if;
  if v_nama = '' then raise exception 'Nama wajib diisi' using errcode = 'SL002'; end if;

  if v_nik <> '' then
    if length(v_nik) <> 16 then raise exception 'NIK harus 16 digit' using errcode = 'SL002'; end if;
    v_hash := app.hash_nik(v_nik);
    select * into v_ada from nelayan where nik_hash = v_hash and id <> v_id;
    if found then
      return jsonb_build_object('ok', false, 'kode', 'nik_ganda', 'nelayan_id', v_ada.id,
        'kode_nelayan', v_ada.kode_nelayan, 'nama_terdaftar', v_ada.nama,
        'pesan', 'NIK sudah terdaftar atas kode ' || v_ada.kode_nelayan);
    end if;
    v_luar := left(v_nik, 4) <> '9109';
  elsif v_baru then
    raise exception 'NIK wajib diisi' using errcode = 'SL002';
  end if;

  if v_baru then
    if v_luar then v_status := 'perlu_cek'; end if;
    insert into nelayan (id, nama, nik_hash, nik_last4, jenis_kelamin, kampung_id, alamat, no_hp,
                         kelompok_nelayan, status_verifikasi, is_dummy)
    values (v_id, v_nama, v_hash, right(v_nik, 4), nullif(p->>'jenis_kelamin',''), v_kampung, p->>'alamat',
            nullif(p->>'no_hp',''), nullif(p->>'kelompok_nelayan',''), v_status, p_dummy)
    returning kode_nelayan into v_kode;
  else
    update nelayan set nama = v_nama,
      nik_hash = coalesce(v_hash, nik_hash),
      nik_last4 = case when v_hash is null then nik_last4 else right(v_nik, 4) end,
      jenis_kelamin = coalesce(nullif(p->>'jenis_kelamin',''), jenis_kelamin),
      kampung_id = coalesce(v_kampung, kampung_id),
      alamat = coalesce(p->>'alamat', alamat),
      no_hp = case when p ? 'no_hp' then nullif(p->>'no_hp','') else no_hp end,
      kelompok_nelayan = case when p ? 'kelompok_nelayan' then nullif(p->>'kelompok_nelayan','') else kelompok_nelayan end,
      status_verifikasi = case when v_luar then 'perlu_cek'::status_verifikasi else status_verifikasi end
    where id = v_id returning kode_nelayan into v_kode;
  end if;

  if v_luar and not exists (select 1 from temuan_verifikasi
       where nelayan_id = v_id and jenis = 'nik_luar_wilayah' and status = 'terbuka') then
    insert into temuan_verifikasi (jenis, nelayan_id, deskripsi, is_dummy)
    values ('nik_luar_wilayah', v_id, 'NIK ' || v_kode || ' tidak berawalan 9109 (luar Kab. Mimika)', p_dummy);
  end if;
  if (v_baru or lower(v_nama) <> lower(trim(v_lama.nama)) or v_hash is distinct from v_lama.nik_hash)
     and exists (select 1 from nelayan where lower(trim(nama)) = lower(v_nama) and id <> v_id) then
    insert into temuan_verifikasi (jenis, nelayan_id, deskripsi, is_dummy)
    values ('nama_ganda_beda_nik', v_id,
      format('Nama "%s" (%s) sama dengan %s tetapi NIK berbeda', v_nama, v_kode,
        (select string_agg(kode_nelayan, ', ') from nelayan where lower(trim(nama)) = lower(v_nama) and id <> v_id)),
      p_dummy);
  end if;

  select status_verifikasi into v_status from nelayan where id = v_id;
  return jsonb_build_object('ok', true, 'nelayan_id', v_id, 'kode_nelayan', v_kode,
                            'status_verifikasi', v_status, 'luar_wilayah', v_luar);
end $$;
revoke all on function app.simpan_nelayan(jsonb, boolean) from public;

create function public.simpan_nelayan(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if app.peran() is null then raise exception 'Harus login' using errcode = '42501'; end if;
  return app.simpan_nelayan(p);
end $$;

-- ============ SIMPAN SATU ITEM SINKRON ============
create function app.simpan_item(p_tipe text, p_uuid uuid, d jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_peran role_pengguna := app.peran();
  v_spbu uuid := app.spbu_saya();
  v_nelayan uuid := nullif(d->>'nelayan_id','')::uuid;
  r jsonb;
  x jsonb;
begin
  if p_tipe in ('transaksi_bbm','pembelian_ikan','transaksi_perbekalan') then
    if v_peran is null or v_peran not in ('petugas_spbu','pengelola_spbu') then
      raise exception 'Tidak berhak menginput transaksi SPBU' using errcode = '42501';
    end if;
    if nullif(d->>'spbu_id','') is not null and (d->>'spbu_id')::uuid <> v_spbu then
      raise exception 'Transaksi untuk SPBU lain' using errcode = '42501';
    end if;
  end if;

  if p_tipe = 'transaksi_bbm' then
    insert into transaksi_bbm (id, client_uuid, spbu_id, surat_rekomendasi_id, nelayan_id, kapal_id, waktu_transaksi,
      jenis_bbm, liter, metode_bayar, rencana_melaut_id, foto_bukti_url, synced_at)
    values (p_uuid, p_uuid, v_spbu, (d->>'surat_rekomendasi_id')::uuid, v_nelayan, (d->>'kapal_id')::uuid,
      (d->>'waktu_transaksi')::timestamptz, (d->>'jenis_bbm')::jenis_bbm, (d->>'liter')::numeric,
      coalesce(d->>'metode_bayar','tunai')::metode_bayar_bbm, nullif(d->>'rencana_melaut_id','')::uuid,
      d->>'foto_bukti_url', now());

  elsif p_tipe = 'pembelian_ikan' then
    if jsonb_array_length(coalesce(d->'detail','[]')) = 0 then
      raise exception 'Setoran ikan tanpa rincian' using errcode = 'SL002';
    end if;
    insert into pembelian_ikan (id, client_uuid, spbu_id, nelayan_id, kapal_id, rencana_melaut_id, waktu_transaksi,
      metode_bayar, potongan_bon_rp, synced_at)
    values (p_uuid, p_uuid, v_spbu, v_nelayan, nullif(d->>'kapal_id','')::uuid, nullif(d->>'rencana_melaut_id','')::uuid,
      (d->>'waktu_transaksi')::timestamptz, coalesce(d->>'metode_bayar','tunai')::metode_bayar_ikan,
      coalesce((d->>'potongan_bon_rp')::numeric, 0), now());
    for x in select * from jsonb_array_elements(d->'detail') loop
      insert into pembelian_ikan_detail (pembelian_ikan_id, jenis_ikan, grade, berat_kg, harga_per_kg, alasan_harga)
      values (p_uuid, x->>'jenis_ikan', (x->>'grade')::grade_ikan, (x->>'berat_kg')::numeric,
              (x->>'harga_per_kg')::numeric, nullif(x->>'alasan_harga',''));
    end loop;

  elsif p_tipe = 'transaksi_perbekalan' then
    if jsonb_array_length(coalesce(d->'detail','[]')) = 0 then
      raise exception 'Transaksi perbekalan tanpa barang' using errcode = 'SL002';
    end if;
    insert into transaksi_perbekalan (id, client_uuid, spbu_id, nelayan_id, rencana_melaut_id, waktu_transaksi, metode_bayar, synced_at)
    values (p_uuid, p_uuid, v_spbu, v_nelayan, nullif(d->>'rencana_melaut_id','')::uuid,
      (d->>'waktu_transaksi')::timestamptz, coalesce(d->>'metode_bayar','tunai')::metode_bayar_barang, now());
    for x in select * from jsonb_array_elements(d->'detail') loop
      insert into transaksi_perbekalan_detail (transaksi_perbekalan_id, barang_id, qty)
      values (p_uuid, (x->>'barang_id')::uuid, (x->>'qty')::numeric);
    end loop;

  elsif p_tipe = 'rencana_melaut' then
    if v_peran is null or v_peran not in ('petugas_spbu','pengelola_spbu','fasilitator') then
      raise exception 'Tidak berhak menginput rencana melaut' using errcode = '42501';
    end if;
    if (v_peran = 'fasilitator' and not app.nelayan_dampingan(v_nelayan))
       or (v_peran <> 'fasilitator' and not app.nelayan_di_spbu(v_nelayan, v_spbu)) then
      raise exception 'Nelayan di luar wilayah tugas Anda' using errcode = '42501';
    end if;
    insert into rencana_melaut (id, client_uuid, nelayan_id, kapal_id, tanggal_berangkat, estimasi_hari,
      estimasi_bbm_liter, estimasi_biaya_perbekalan, dibuat_oleh_role, synced_at, is_dummy)
    values (p_uuid, p_uuid, v_nelayan, nullif(d->>'kapal_id','')::uuid, (d->>'tanggal_berangkat')::date,
      coalesce((d->>'estimasi_hari')::int, 1), (d->>'estimasi_bbm_liter')::numeric,
      (d->>'estimasi_biaya_perbekalan')::numeric, v_peran, now(),
      coalesce((select is_dummy from nelayan where id = v_nelayan), false));

  elsif p_tipe = 'nelayan' then
    if v_peran is distinct from 'fasilitator' then
      raise exception 'Hanya fasilitator yang menyinkronkan data nelayan' using errcode = '42501';
    end if;
    r := app.simpan_nelayan(d);
    if not (r->>'ok')::boolean then raise exception '%', r->>'pesan' using errcode = 'SL002'; end if;

  elsif p_tipe = 'kapal' then
    if v_peran is distinct from 'fasilitator'
       or not app.nelayan_dampingan(v_nelayan)
       or exists (select 1 from kapal k where k.id = (d->>'id')::uuid and not app.nelayan_dampingan(k.nelayan_id)) then
      raise exception 'Kapal di luar wilayah tugas Anda' using errcode = '42501';
    end if;
    insert into kapal (id, nelayan_id, nama_kapal, ukuran_gt, mesin_pk, jumlah_mesin, jenis_bbm, jumlah_abk, is_dummy)
    values ((d->>'id')::uuid, v_nelayan, d->>'nama_kapal', (d->>'ukuran_gt')::numeric, (d->>'mesin_pk')::int,
      coalesce((d->>'jumlah_mesin')::int, 1), coalesce(d->>'jenis_bbm','pertalite')::jenis_bbm,
      coalesce((d->>'jumlah_abk')::int, 4), coalesce((select is_dummy from nelayan where id = v_nelayan), false))
    on conflict (id) do update set nama_kapal = excluded.nama_kapal, ukuran_gt = excluded.ukuran_gt,
      mesin_pk = excluded.mesin_pk, jumlah_mesin = excluded.jumlah_mesin, jenis_bbm = excluded.jenis_bbm,
      jumlah_abk = excluded.jumlah_abk;
  else
    raise exception 'Tipe tidak dikenal: %', p_tipe using errcode = 'SL002';
  end if;
end $$;
revoke all on function app.simpan_item(text, uuid, jsonb) from public;

-- ============ SYNC BATCH ============
-- payload: {"items":[{"client_uuid","tipe","waktu","data":{}, "ajukan_override":bool}]}
create function public.sync_batch(payload jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_peran role_pengguna := app.peran();
  v_spbu uuid := app.spbu_saya();
  it jsonb;
  d jsonb;
  v_uuid uuid;
  v_tipe text;
  v_hasil jsonb := '[]';
  v_status text;
  v_alasan text;
  v_ada boolean;
  v_masalah sync_masalah%rowtype;
  v_kode text;
begin
  if v_peran is null or v_peran not in ('petugas_spbu','pengelola_spbu','fasilitator') then
    raise exception 'Tidak berhak melakukan sinkronisasi' using errcode = '42501';
  end if;

  for it in
    select value from jsonb_array_elements(coalesce(payload->'items','[]')) with ordinality as a(value, n)
    order by (value->>'waktu')::timestamptz, n
  loop
    v_uuid := (it->>'client_uuid')::uuid;
    v_tipe := it->>'tipe';
    d := it->'data';
    v_status := 'synced';
    v_alasan := null;

    -- Idempoten: kiriman ulang mengembalikan hasil yang sama
    v_ada := case v_tipe
      when 'transaksi_bbm' then exists (select 1 from transaksi_bbm where client_uuid = v_uuid and status_validasi <> 'ditolak')
      when 'pembelian_ikan' then exists (select 1 from pembelian_ikan where client_uuid = v_uuid)
      when 'transaksi_perbekalan' then exists (select 1 from transaksi_perbekalan where client_uuid = v_uuid)
      when 'rencana_melaut' then exists (select 1 from rencana_melaut where client_uuid = v_uuid)
      else false end;
    if not v_ada then
      select * into v_masalah from sync_masalah where client_uuid = v_uuid;
      if found then
        v_status := case v_masalah.status when 'disetujui' then 'synced' when 'conflict' then 'conflict' else 'rejected' end;
        v_alasan := case when v_status = 'synced' then null else coalesce(v_masalah.catatan, v_masalah.alasan) end;
      else
        begin
          set constraints all deferred;
          perform app.simpan_item(v_tipe, v_uuid, d);
          set constraints all immediate; -- jalankan pemeriksaan tertunda di dalam blok ini
          set constraints all deferred;
        exception when others then
          get stacked diagnostics v_alasan = message_text, v_kode = returned_sqlstate;
          if v_kode = 'SL001' then v_status := 'conflict';
          elsif v_kode in ('SL002','42501') or left(v_kode, 2) in ('22','23') then v_status := 'rejected';
          else v_status := 'error'; -- gangguan sementara: tetap antre di HP
          end if;
          if v_status in ('conflict','rejected') and v_kode <> '42501' then
            insert into sync_masalah (client_uuid, spbu_id, tipe, status, alasan, payload, diajukan_oleh, is_dummy)
            values (v_uuid, v_spbu, v_tipe, v_status, v_alasan, d - 'nik', app.uid(),
              coalesce((select is_dummy from nelayan where id::text = d->>'nelayan_id'), false))
            on conflict (client_uuid) do nothing;
          end if;
        end;
      end if;
    end if;

    v_hasil := v_hasil || jsonb_build_object('client_uuid', v_uuid, 'status', v_status, 'alasan', v_alasan);
  end loop;

  update profiles set last_sync_at = now() where id = app.uid();
  return jsonb_build_object('hasil', v_hasil, 'waktu_server', now());
end $$;

-- ============ OVERRIDE ============
create function public.putuskan_override(p_id uuid, p_setuju boolean, p_alasan text) returns void
language plpgsql security definer set search_path = public as $$
declare m sync_masalah%rowtype; d jsonb;
begin
  if app.peran() is distinct from 'pengelola_spbu' then
    raise exception 'Hanya pengelola SPBU yang boleh memutuskan override' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_alasan,''))) = 0 then raise exception 'Alasan wajib diisi' using errcode = 'SL002'; end if;
  select * into m from sync_masalah where id = p_id and spbu_id = app.spbu_saya() for update;
  if not found or m.status not in ('conflict','rejected') then
    raise exception 'Data tidak ditemukan atau sudah ditangani' using errcode = 'SL002';
  end if;
  d := m.payload;
  if p_setuju then
    if m.tipe <> 'transaksi_bbm' or m.status <> 'conflict' then
      raise exception 'Hanya konflik transaksi BBM yang bisa di-override' using errcode = 'SL002';
    end if;
    -- Pencatat asli tetap petugas yang menginput (dibaca trigger a_meta)
    perform set_config('app.pencatat', coalesce(m.diajukan_oleh::text, ''), true);
    insert into transaksi_bbm (id, client_uuid, spbu_id, surat_rekomendasi_id, nelayan_id, kapal_id, waktu_transaksi,
      jenis_bbm, liter, metode_bayar, status_validasi, alasan_override, rencana_melaut_id, foto_bukti_url, synced_at)
    values (m.client_uuid, m.client_uuid, m.spbu_id, (d->>'surat_rekomendasi_id')::uuid, (d->>'nelayan_id')::uuid,
      (d->>'kapal_id')::uuid, (d->>'waktu_transaksi')::timestamptz, (d->>'jenis_bbm')::jenis_bbm, (d->>'liter')::numeric,
      coalesce(d->>'metode_bayar','tunai')::metode_bayar_bbm, 'override', p_alasan,
      nullif(d->>'rencana_melaut_id','')::uuid, d->>'foto_bukti_url', now());
    perform set_config('app.pencatat', '', true);
  end if;
  update sync_masalah set status = case when p_setuju then 'disetujui' else 'ditolak' end,
    catatan = p_alasan, ditangani_oleh = app.uid(), ditangani_at = now() where id = p_id;
  insert into audit_log (user_id, aksi, tabel, record_id, data_baru)
  values (app.uid(), 'override', 'sync_masalah', p_id, jsonb_build_object('setuju', p_setuju, 'alasan', p_alasan));
end $$;

-- Soft delete dengan alasan (aturan 18)
create function public.hapus_transaksi(p_tabel text, p_id uuid, p_alasan text) returns void
language plpgsql security definer set search_path = public as $$
declare v_peran role_pengguna := app.peran(); v_ok boolean;
begin
  if p_tabel not in ('transaksi_bbm','pembelian_ikan','transaksi_perbekalan','rencana_melaut',
                     'penerimaan_bbm','produksi_olahan','penjualan_olahan') then
    raise exception 'Tabel tidak dikenal' using errcode = 'SL002';
  end if;
  if length(trim(coalesce(p_alasan,''))) = 0 then raise exception 'Alasan wajib diisi' using errcode = 'SL002'; end if;
  if v_peran is null or v_peran not in ('petugas_spbu','pengelola_spbu','fasilitator') then
    raise exception 'Tidak berhak menghapus' using errcode = '42501';
  end if;
  if p_tabel = 'rencana_melaut' then
    execute 'select exists(select 1 from rencana_melaut where id = $1 and (created_by = auth.uid()
             or ($2 = ''pengelola_spbu'' and app.nelayan_di_spbu(nelayan_id, app.spbu_saya()))))'
      into v_ok using p_id, v_peran::text;
  else
    execute format('select exists(select 1 from %I where id = $1 and spbu_id = app.spbu_saya()
             and ($2 = ''pengelola_spbu'' or created_by = auth.uid()))', p_tabel)
      into v_ok using p_id, v_peran::text;
  end if;
  if not v_ok then raise exception 'Data tidak ditemukan atau bukan hak Anda' using errcode = '42501'; end if;
  -- trg_meta menegakkan batas "hari yang sama" untuk petugas
  execute format('update %I set deleted_at = now(), alasan_hapus = $2 where id = $1 and deleted_at is null', p_tabel)
    using p_id, p_alasan;
end $$;

create function public.bbm_hari_ini() returns table (nelayan_id uuid, kapal_id uuid)
language sql stable security definer set search_path = public as $$
  select t.nelayan_id, t.kapal_id from transaksi_bbm t
  where app.peran() in ('petugas_spbu','pengelola_spbu') and t.spbu_id = app.spbu_saya()
    and t.deleted_at is null and t.status_validasi <> 'ditolak' and app.tgl_wit(t.waktu_transaksi) = app.hari_ini()
$$;

create function public.tandai_surat_kedaluwarsa() returns integer language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  if app.peran() is null or app.peran() not in ('admin_dinas','super_admin') then
    raise exception 'Tidak berhak' using errcode = '42501';
  end if;
  -- Tenggang 7 hari agar transaksi offline yang sah masih bisa tersinkron
  with u as (
    update surat_rekomendasi set status = 'kedaluwarsa'
    where status = 'aktif' and berlaku_sampai < app.hari_ini() - 7 returning id, nelayan_id, nomor_surat, is_dummy
  ), t as (
    insert into temuan_verifikasi (jenis, nelayan_id, surat_rekomendasi_id, deskripsi, is_dummy)
    select 'surat_kedaluwarsa', nelayan_id, id, 'Surat ' || nomor_surat || ' sudah kedaluwarsa', is_dummy from u returning 1
  )
  select count(*) into v from t;
  return v;
end $$;

-- ============ IMPOR REKAP SURAT REKOMENDASI ============
create function public.impor_surat(p_nama_file text, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  x jsonb; r jsonb;
  v_n int := 0; v_ok int := 0;
  v_err jsonb := '[]';
  v_spbu uuid; v_kampung uuid; v_nelayan uuid; v_surat uuid;
  v_mulai date; v_jumlah int; v_satuan satuan_periode;
  v_pesan text;
begin
  if app.peran() is null or app.peran() not in ('admin_dinas','super_admin') then
    raise exception 'Hanya admin dinas yang boleh mengimpor' using errcode = '42501';
  end if;
  for x in select * from jsonb_array_elements(p_rows) loop
    v_n := v_n + 1;
    begin
      select id into v_spbu from spbu
        where position(kode_penyalur in coalesce(x->>'penyalur','')) > 0 or lower(nama) = lower(trim(x->>'penyalur')) limit 1;
      if v_spbu is null then raise exception 'Penyalur "%" tidak dikenal', x->>'penyalur'; end if;
      select id into v_kampung from kampung where position(lower(nama) in lower(coalesce(x->>'alamat',''))) > 0 limit 1;
      if exists (select 1 from surat_rekomendasi where nomor_surat = trim(x->>'nomor_surat')) then
        raise exception 'Nomor surat % sudah ada', x->>'nomor_surat';
      end if;

      r := app.simpan_nelayan(jsonb_build_object('nik', x->>'nik', 'nama', x->>'nama',
             'alamat', x->>'alamat', 'kampung_id', v_kampung));
      v_nelayan := (r->>'nelayan_id')::uuid;
      if not (r->>'ok')::boolean then
        insert into temuan_verifikasi (jenis, nelayan_id, deskripsi) values ('nik_ganda', v_nelayan,
          format('Impor %s baris %s: NIK atas nama "%s" sudah terdaftar atas %s ("%s"), nomor surat %s',
            p_nama_file, x->>'baris', x->>'nama', r->>'kode_nelayan', r->>'nama_terdaftar', x->>'nomor_surat'));
        if lower(trim(r->>'nama_terdaftar')) <> lower(trim(x->>'nama')) then
          v_err := v_err || jsonb_build_object('baris', x->>'baris', 'pesan', r->>'pesan' || ' dengan nama berbeda');
          continue;
        end if;
      end if;

      v_satuan := (x->>'satuan_periode')::satuan_periode;
      v_jumlah := (x->>'jumlah_periode')::int;
      v_mulai := (x->>'berlaku_mulai')::date;
      insert into surat_rekomendasi (nomor_surat, nelayan_id, spbu_id, jenis_bbm, sektor, sub_sektor, alokasi_liter,
        satuan_periode, jumlah_periode, berlaku_mulai, berlaku_sampai, status, alasan_pencabutan)
      values (trim(x->>'nomor_surat'), v_nelayan, v_spbu, (x->>'jenis_bbm')::jenis_bbm, x->>'sektor', x->>'sub_sektor',
        (x->>'alokasi_liter')::numeric, v_satuan, v_jumlah, v_mulai,
        (v_mulai + case when v_satuan = 'per_minggu' then make_interval(weeks => v_jumlah)
                        else make_interval(months => v_jumlah) end)::date - 1,
        coalesce(x->>'status','aktif')::status_surat, nullif(x->>'alasan_pencabutan',''))
      returning id into v_surat;
      v_ok := v_ok + 1;
    exception when others then
      get stacked diagnostics v_pesan = message_text;
      v_err := v_err || jsonb_build_object('baris', x->>'baris', 'pesan', v_pesan);
    end;
  end loop;

  insert into import_batch (jenis, nama_file, jumlah_baris, jumlah_berhasil, jumlah_gagal, log_error, diimpor_oleh)
  values ('surat_rekomendasi', p_nama_file, v_n, v_ok, v_n - v_ok, v_err, app.uid());
  return jsonb_build_object('jumlah_baris', v_n, 'berhasil', v_ok, 'gagal', v_n - v_ok, 'error', v_err);
end $$;

-- ============ LOGIN PIN (dipanggil Edge Function dengan service role) ============
-- Password Auth = HMAC(PIN, pepper rahasia), sehingga PIN tidak bisa ditebak langsung ke endpoint Auth.
create function public.layanan_password_pin(p_username text, p_pin text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select encode(hmac(lower(trim(p_username)) || ':' || p_pin, app.rahasia('pin_pepper'), 'sha256'), 'hex')
$$;

-- Hitung percobaan SEBELUM verifikasi agar percobaan paralel tidak lolos
create function public.layanan_mulai_login(p_username text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v app.percobaan_login%rowtype; u text := lower(trim(p_username));
begin
  insert into app.percobaan_login (username) values (u) on conflict do nothing;
  select * into v from app.percobaan_login where username = u for update;
  if v.terkunci_sampai > now() then
    return jsonb_build_object('boleh', false, 'terkunci_sampai', v.terkunci_sampai);
  end if;
  if v.terkunci_sampai is not null then v.gagal := 0; end if;
  v.gagal := v.gagal + 1;
  update app.percobaan_login set gagal = v.gagal,
    terkunci_sampai = case when v.gagal >= 5 then now() + interval '15 minutes' end
    where username = u;
  return jsonb_build_object('boleh', true, 'sisa_percobaan', greatest(0, 5 - v.gagal));
end $$;

create function public.layanan_login_berhasil(p_username text) returns void language sql security definer set search_path = public as $$
  delete from app.percobaan_login where username = lower(trim(p_username))
$$;

revoke all on function public.layanan_password_pin(text, text) from public, anon, authenticated;
revoke all on function public.layanan_mulai_login(text) from public, anon, authenticated;
revoke all on function public.layanan_login_berhasil(text) from public, anon, authenticated;
grant execute on function public.layanan_password_pin(text, text) to service_role;
grant execute on function public.layanan_mulai_login(text) to service_role;
grant execute on function public.layanan_login_berhasil(text) to service_role;

revoke all on function public.simpan_nelayan(jsonb), public.sync_batch(jsonb),
  public.putuskan_override(uuid, boolean, text), public.hapus_transaksi(text, uuid, text),
  public.bbm_hari_ini(), public.tandai_surat_kedaluwarsa(), public.impor_surat(text, jsonb) from public, anon;
grant execute on function public.simpan_nelayan(jsonb), public.sync_batch(jsonb),
  public.putuskan_override(uuid, boolean, text), public.hapus_transaksi(text, uuid, text),
  public.bbm_hari_ini(), public.tandai_surat_kedaluwarsa(), public.impor_surat(text, jsonb) to authenticated;
