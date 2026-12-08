-- SILANKO 002: fungsi bantu, validasi (aturan 1-19), bon, stok, audit
-- Kode error: SL001 = konflik (kuota/harian/stok, bisa di-override pengelola), SL002 = ditolak.

-- ============ BANTU ============
create function app.uid() returns uuid language sql stable as $$ select auth.uid() $$;

-- Role pengguna aktif. NULL = anon, akun nonaktif, atau konteks server (seed).
create function app.peran() returns role_pengguna language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and aktif
$$;
create function app.spbu_saya() returns uuid language sql stable security definer set search_path = public as $$
  select spbu_id from profiles where id = auth.uid() and aktif
$$;
create function app.nelayan_saya() returns uuid language sql stable security definer set search_path = public as $$
  select nelayan_id from profiles where id = auth.uid() and aktif and role = 'nelayan'
$$;
create function app.kampung_saya(p_kampung uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from fasilitator_kampung f where f.fasilitator_id = auth.uid() and f.kampung_id = p_kampung)
$$;
create function app.nelayan_dampingan(p_nelayan uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from nelayan n where n.id = p_nelayan and app.kampung_saya(n.kampung_id))
$$;
-- Nelayan terlihat oleh SPBU bila punya surat/transaksi di SPBU itu, atau belum terikat SPBU mana pun.
create function app.nelayan_di_spbu(p_nelayan uuid, p_spbu uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from surat_rekomendasi where nelayan_id = p_nelayan and spbu_id = p_spbu)
      or exists (select 1 from pembelian_ikan where nelayan_id = p_nelayan and spbu_id = p_spbu)
      or exists (select 1 from transaksi_perbekalan where nelayan_id = p_nelayan and spbu_id = p_spbu)
      or not exists (select 1 from surat_rekomendasi where nelayan_id = p_nelayan)
$$;

create function app.tgl_wit(p timestamptz) returns date language sql immutable as $$
  select (p at time zone 'Asia/Jayapura')::date
$$;
create function app.hari_ini() returns date language sql stable as $$ select app.tgl_wit(now()) $$;

-- Awal periode kuota (Senin / tanggal 1) menurut WIT
create function app.awal_periode(p_satuan satuan_periode, p_waktu timestamptz) returns date language sql immutable as $$
  select date_trunc(case when p_satuan = 'per_minggu' then 'week' else 'month' end,
                    p_waktu at time zone 'Asia/Jayapura')::date
$$;

create function app.terpakai_total(p_surat uuid, p_kecuali uuid default null) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(liter), 0) from transaksi_bbm
  where surat_rekomendasi_id = p_surat and status_validasi in ('valid','override')
    and deleted_at is null and id is distinct from p_kecuali
$$;

create function app.terpakai_periode(p_surat uuid, p_waktu timestamptz, p_kecuali uuid default null) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(t.liter), 0)
  from transaksi_bbm t join surat_rekomendasi s on s.id = t.surat_rekomendasi_id
  where s.id = p_surat and t.status_validasi in ('valid','override') and t.deleted_at is null
    and t.id is distinct from p_kecuali
    and app.awal_periode(s.satuan_periode, t.waktu_transaksi) = app.awal_periode(s.satuan_periode, p_waktu)
$$;

-- Sisa kuota periode: dibatasi juga oleh sisa total surat
create function app.sisa_periode(p_surat uuid, p_waktu timestamptz, p_kecuali uuid default null) returns numeric
language sql stable security definer set search_path = public as $$
  select greatest(0, least(
    s.alokasi_liter - app.terpakai_periode(s.id, p_waktu, p_kecuali),
    s.total_alokasi_liter - app.terpakai_total(s.id, p_kecuali)))
  from surat_rekomendasi s where s.id = p_surat
$$;

create function app.stok_bbm(p_spbu uuid, p_jenis jenis_bbm, p_kecuali uuid default null) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(liter) from penerimaan_bbm where spbu_id = p_spbu and jenis_bbm = p_jenis and deleted_at is null), 0)
       - coalesce((select sum(liter) from transaksi_bbm where spbu_id = p_spbu and jenis_bbm = p_jenis
                   and status_validasi in ('valid','override') and deleted_at is null and id is distinct from p_kecuali), 0)
$$;

create function app.saldo_bon(p_nelayan uuid, p_spbu uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(debit_rp - kredit_rp), 0) from bon_nelayan where nelayan_id = p_nelayan and spbu_id = p_spbu
$$;

create function app.posting_bon(p_tabel text, p_id uuid, p_nelayan uuid, p_spbu uuid,
  p_debit numeric, p_kredit numeric, p_waktu timestamptz, p_dummy boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_debit,0) = 0 and coalesce(p_kredit,0) = 0 then
    delete from bon_nelayan where sumber_tabel = p_tabel and sumber_id = p_id;
  else
    insert into bon_nelayan (nelayan_id, spbu_id, sumber_tabel, sumber_id, debit_rp, kredit_rp, waktu, is_dummy)
    values (p_nelayan, p_spbu, p_tabel, p_id, coalesce(p_debit,0), coalesce(p_kredit,0), p_waktu, p_dummy)
    on conflict (sumber_tabel, sumber_id) do update
      set nelayan_id = excluded.nelayan_id, spbu_id = excluded.spbu_id,
          debit_rp = excluded.debit_rp, kredit_rp = excluded.kredit_rp, waktu = excluded.waktu;
  end if;
end $$;

-- ============ METADATA TRANSAKSI (aturan 18) ============
create function app.trg_meta() returns trigger language plpgsql security definer set search_path = public as $$
declare v_peran role_pengguna := app.peran();
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    if app.uid() is not null then
      new.created_by := coalesce(nullif(current_setting('app.pencatat', true), '')::uuid, app.uid());
      new.created_at := now();
    end if;
    -- Tanda dummy tidak boleh diisi klien (rencana_melaut diisi server dari data nelayan)
    if v_peran is not null and v_peran <> 'super_admin' and tg_table_name <> 'rencana_melaut' then
      new.is_dummy := false;
    end if;
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.client_uuid := old.client_uuid;
    if v_peran = 'admin_dinas' or v_peran = 'nelayan' then
      raise exception 'Role ini tidak boleh mengubah transaksi' using errcode = '42501';
    end if;
    if v_peran in ('petugas_spbu','fasilitator')
       and (old.created_by is distinct from app.uid() or app.tgl_wit(old.created_at) <> app.hari_ini()) then
      raise exception 'Hanya pembuat yang boleh mengubah, dan hanya di hari yang sama' using errcode = '42501';
    end if;
    -- Memulihkan transaksi terhapus akan melewati pemeriksaan kuota/stok
    if old.deleted_at is not null and new.deleted_at is null then
      raise exception 'Transaksi yang sudah dihapus tidak bisa dipulihkan' using errcode = 'SL002';
    end if;
    if new.deleted_at is not null and old.deleted_at is null and length(trim(coalesce(new.alasan_hapus,''))) = 0 then
      raise exception 'Alasan penghapusan wajib diisi' using errcode = 'SL002';
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['penerimaan_bbm','rencana_melaut','transaksi_bbm','pembelian_ikan',
                           'transaksi_perbekalan','produksi_olahan','penjualan_olahan'] loop
    execute format('create trigger a_meta before insert or update on %I for each row execute function app.trg_meta()', t);
  end loop;
end $$;

create function app.trg_sentuh() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' and auth.uid() is not null then new.created_by := auth.uid(); end if;
  return new;
end $$;
create trigger a_sentuh before insert or update on nelayan for each row execute function app.trg_sentuh();
create trigger a_sentuh before insert or update on kapal for each row execute function app.trg_sentuh();

create function app.trg_sentuh_surat() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' and auth.uid() is not null then new.diterbitkan_oleh := auth.uid(); end if;
  if new.kapal_id is not null and not exists
     (select 1 from kapal k where k.id = new.kapal_id and k.nelayan_id = new.nelayan_id) then
    raise exception 'Kapal pada surat bukan milik nelayan tersebut' using errcode = 'SL002';
  end if;
  return new;
end $$;
create trigger a_sentuh before insert or update on surat_rekomendasi for each row execute function app.trg_sentuh_surat();

-- ============ TRANSAKSI BBM (aturan 1-8, 19) ============
create function app.trg_bbm() returns trigger language plpgsql security definer set search_path = public as $$
declare
  s surat_rekomendasi%rowtype;
  n nelayan%rowtype;
  v_peran role_pengguna := app.peran();
  v_tgl date := app.tgl_wit(new.waktu_transaksi);
  v_sisa numeric;
  v_override boolean;
  v_hitung_ulang boolean;
begin
  select * into n from nelayan where id = new.nelayan_id;
  if n.is_dummy then new.is_dummy := true; end if;

  -- Penghapusan / perubahan kolom non-kuota tidak divalidasi ulang
  v_hitung_ulang := tg_op = 'INSERT' or row(new.liter, new.surat_rekomendasi_id, new.nelayan_id, new.kapal_id,
      new.waktu_transaksi, new.jenis_bbm, new.spbu_id, new.status_validasi)
    is distinct from row(old.liter, old.surat_rekomendasi_id, old.nelayan_id, old.kapal_id,
      old.waktu_transaksi, old.jenis_bbm, old.spbu_id, old.status_validasi);

  -- Harga selalu dari server (aturan 19)
  if v_hitung_ulang then
    select harga_per_liter into new.harga_per_liter from harga_bbm
      where spbu_id = new.spbu_id and jenis_bbm = new.jenis_bbm and berlaku_mulai <= new.waktu_transaksi
      order by berlaku_mulai desc limit 1;
    if new.harga_per_liter is null then
      raise exception 'Harga BBM aktif belum diatur' using errcode = 'SL002';
    end if;
  else
    new.harga_per_liter := old.harga_per_liter;
  end if;
  new.total_rp := round(new.liter * new.harga_per_liter);

  if not v_hitung_ulang or new.deleted_at is not null or new.status_validasi = 'ditolak' then
    return new;
  end if;

  v_override := new.status_validasi = 'override';
  if v_override then
    if v_peran is not null and v_peran not in ('pengelola_spbu','super_admin') then
      raise exception 'Hanya pengelola SPBU yang boleh override' using errcode = '42501';
    end if;
    if length(trim(coalesce(new.alasan_override,''))) = 0 then
      raise exception 'Alasan override wajib diisi' using errcode = 'SL002';
    end if;
  else
    new.alasan_override := null;
  end if;

  if new.waktu_transaksi > now() + interval '1 day' then
    raise exception 'Waktu transaksi berada di masa depan (periksa jam HP)' using errcode = 'SL002';
  end if;

  -- Waktu terlalu lampau bisa dipakai mengakali kuota periode: serahkan ke pengelola
  if tg_op = 'INSERT' and v_peran = 'petugas_spbu' and new.waktu_transaksi < now() - interval '14 days' then
    raise exception 'Transaksi lebih lama dari 14 hari, perlu persetujuan pengelola' using errcode = 'SL001';
  end if;

  -- Kunci surat dan stok agar dua sinkron bersamaan tidak memakai kuota yang sama
  select * into s from surat_rekomendasi where id = new.surat_rekomendasi_id for update;
  if not found then raise exception 'Surat rekomendasi tidak ditemukan' using errcode = 'SL002'; end if;
  perform pg_advisory_xact_lock(hashtext(new.spbu_id::text || new.jenis_bbm::text));

  if s.nelayan_id <> new.nelayan_id then
    raise exception 'Surat rekomendasi bukan milik nelayan ini' using errcode = 'SL002';
  end if;
  if not exists (select 1 from kapal k where k.id = new.kapal_id and k.nelayan_id = new.nelayan_id and k.aktif) then
    raise exception 'Kapal tidak aktif atau bukan milik nelayan ini' using errcode = 'SL002';
  end if;
  if s.kapal_id is not null and s.kapal_id <> new.kapal_id then
    raise exception 'Surat ini diterbitkan untuk kapal lain' using errcode = 'SL002';
  end if;
  -- Aturan 1
  if s.status <> 'aktif' then
    raise exception 'Surat rekomendasi tidak aktif (%)', s.status using errcode = 'SL002';
  end if;
  if v_tgl < s.berlaku_mulai or v_tgl > s.berlaku_sampai then
    raise exception 'Tanggal transaksi di luar masa berlaku surat' using errcode = 'SL002';
  end if;
  -- Aturan 2
  if not n.aktif or n.status_verifikasi not in ('terverifikasi','perlu_cek') then
    raise exception 'Nelayan belum terverifikasi (status: %)', n.status_verifikasi using errcode = 'SL002';
  end if;
  -- Aturan 3 & 4
  if new.jenis_bbm <> s.jenis_bbm then
    raise exception 'Jenis BBM tidak sesuai surat (%)', s.jenis_bbm using errcode = 'SL002';
  end if;
  if new.spbu_id <> s.spbu_id then
    raise exception 'SPBU ini bukan penyalur tujuan surat' using errcode = 'SL002';
  end if;
  -- Aturan 5 & 6
  v_sisa := app.sisa_periode(s.id, new.waktu_transaksi, new.id);
  if new.liter > v_sisa and not v_override then
    raise exception 'Melebihi kuota periode ini (sisa % L)', v_sisa using errcode = 'SL001';
  end if;
  -- Aturan 7
  if not v_override and exists (
    select 1 from transaksi_bbm t where t.nelayan_id = new.nelayan_id and t.kapal_id = new.kapal_id
      and t.id <> new.id and t.deleted_at is null and t.status_validasi in ('valid','override')
      and app.tgl_wit(t.waktu_transaksi) = v_tgl) then
    raise exception 'Sudah ada pengisian untuk kapal ini hari tersebut' using errcode = 'SL001';
  end if;
  -- Aturan 8 (override tidak bisa melampaui stok fisik)
  if new.liter > app.stok_bbm(new.spbu_id, new.jenis_bbm, new.id) then
    raise exception 'Liter melebihi stok BBM tercatat' using errcode = 'SL001';
  end if;
  return new;
end $$;
create trigger b_validasi before insert or update on transaksi_bbm for each row execute function app.trg_bbm();

create function app.trg_bbm_sesudah() returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_aktif boolean := new.deleted_at is null and new.status_validasi <> 'ditolak';
  v_status status_verifikasi;
begin
  -- Aturan 15; "potong hasil ikan" juga dicatat sebagai utang agar bisa dipotong saat setor ikan
  perform app.posting_bon('transaksi_bbm', new.id, new.nelayan_id, new.spbu_id,
    case when v_aktif and new.metode_bayar in ('bon','potong_hasil_ikan') then new.total_rp else 0 end,
    0, new.waktu_transaksi, new.is_dummy);

  if tg_op = 'INSERT' and v_aktif then
    select status_verifikasi into v_status from nelayan where id = new.nelayan_id;
    if v_status = 'perlu_cek' then
      insert into temuan_verifikasi (jenis, nelayan_id, surat_rekomendasi_id, transaksi_bbm_id, deskripsi, is_dummy)
      values ('transaksi_mencurigakan', new.nelayan_id, new.surat_rekomendasi_id, new.id,
              'Pengisian BBM oleh nelayan berstatus perlu dicek', new.is_dummy);
    end if;
    if new.status_validasi = 'override' then
      insert into temuan_verifikasi (jenis, nelayan_id, surat_rekomendasi_id, transaksi_bbm_id, deskripsi, is_dummy)
      values ('kuota_terlampaui', new.nelayan_id, new.surat_rekomendasi_id, new.id,
              format('Override %s L: %s', new.liter, new.alasan_override), new.is_dummy);
      insert into audit_log (user_id, aksi, tabel, record_id, data_baru)
      values (app.uid(), 'override', 'transaksi_bbm', new.id, to_jsonb(new));
    end if;
  end if;
  return null;
end $$;
create trigger c_sesudah after insert or update on transaksi_bbm for each row execute function app.trg_bbm_sesudah();

-- ============ PEMBELIAN IKAN (aturan 13, 14, 19) ============
create function app.trg_ikan() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from nelayan where id = new.nelayan_id and is_dummy) then new.is_dummy := true; end if;
  -- Total selalu dihitung dari detail
  select coalesce(sum(berat_kg),0), coalesce(sum(subtotal_rp),0) into new.total_kg, new.total_rp
    from pembelian_ikan_detail where pembelian_ikan_id = new.id;
  if new.metode_bayar <> 'potong_bon' then new.potongan_bon_rp := 0; end if;
  new.dibayar_rp := new.total_rp - new.potongan_bon_rp;
  return new;
end $$;
create trigger b_hitung before insert or update on pembelian_ikan for each row execute function app.trg_ikan();

create function app.trg_ikan_detail() returns trigger language plpgsql security definer set search_path = public as $$
declare v_spbu uuid; v_waktu timestamptz; v_harga numeric;
begin
  select spbu_id, waktu_transaksi into v_spbu, v_waktu from pembelian_ikan where id = new.pembelian_ikan_id;
  select harga_per_kg into v_harga from harga_ikan
    where spbu_id = v_spbu and lower(jenis_ikan) = lower(new.jenis_ikan) and grade = new.grade and berlaku_mulai <= v_waktu
    order by berlaku_mulai desc limit 1;
  if v_harga is not null and abs(new.harga_per_kg - v_harga) > v_harga * 0.2
     and length(trim(coalesce(new.alasan_harga,''))) = 0 then
    raise exception 'Harga % selisih lebih dari 20%% dari harga aktif, wajib isi alasan', new.jenis_ikan using errcode = 'SL002';
  end if;
  new.subtotal_rp := round(new.berat_kg * new.harga_per_kg);
  return new;
end $$;
create trigger b_hitung before insert or update on pembelian_ikan_detail for each row execute function app.trg_ikan_detail();

create function app.trg_ikan_detail_sesudah() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update pembelian_ikan set updated_at = now()
    where id = coalesce(new.pembelian_ikan_id, old.pembelian_ikan_id);
  return null;
end $$;
create trigger c_total after insert or update or delete on pembelian_ikan_detail
  for each row execute function app.trg_ikan_detail_sesudah();

-- Diperiksa di akhir transaksi database, setelah semua baris detail masuk
create function app.trg_ikan_akhir() returns trigger language plpgsql security definer set search_path = public as $$
declare r pembelian_ikan%rowtype; v_saldo numeric;
begin
  select * into r from pembelian_ikan where id = new.id;
  if not found then return null; end if;
  if r.deleted_at is null and r.potongan_bon_rp > 0 then
    perform pg_advisory_xact_lock(hashtext('bon' || r.nelayan_id::text));
    select app.saldo_bon(r.nelayan_id, r.spbu_id)
         + coalesce((select kredit_rp from bon_nelayan where sumber_tabel = 'pembelian_ikan' and sumber_id = r.id), 0)
      into v_saldo;
    if r.potongan_bon_rp > v_saldo then
      raise exception 'Potongan bon (%) melebihi saldo bon (%)', r.potongan_bon_rp, v_saldo using errcode = 'SL002';
    end if;
    if r.potongan_bon_rp > r.total_rp then
      raise exception 'Potongan bon melebihi total pembelian' using errcode = 'SL002';
    end if;
  end if;
  perform app.posting_bon('pembelian_ikan', r.id, r.nelayan_id, r.spbu_id, 0,
    case when r.deleted_at is null then r.potongan_bon_rp else 0 end, r.waktu_transaksi, r.is_dummy);
  return null;
end $$;
create constraint trigger z_akhir after insert or update on pembelian_ikan
  deferrable initially deferred for each row execute function app.trg_ikan_akhir();

-- ============ PERBEKALAN (aturan 15, 16, 19) ============
create function app.trg_bekal() returns trigger language plpgsql security definer set search_path = public as $$
declare d record;
begin
  if exists (select 1 from nelayan where id = new.nelayan_id and is_dummy) then new.is_dummy := true; end if;
  select coalesce(sum(subtotal_rp),0) into new.total_rp
    from transaksi_perbekalan_detail where transaksi_perbekalan_id = new.id;
  if tg_op = 'UPDATE' then
    if new.deleted_at is not null and old.deleted_at is null then
      for d in select barang_id, qty from transaksi_perbekalan_detail where transaksi_perbekalan_id = new.id loop
        update barang_perbekalan set stok = stok + d.qty where id = d.barang_id;
      end loop;
    end if;
  end if;
  return new;
end $$;
create trigger b_hitung before insert or update on transaksi_perbekalan for each row execute function app.trg_bekal();

create function app.trg_bekal_sesudah() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform app.posting_bon('transaksi_perbekalan', new.id, new.nelayan_id, new.spbu_id,
    case when new.deleted_at is null and new.metode_bayar = 'bon' then new.total_rp else 0 end,
    0, new.waktu_transaksi, new.is_dummy);
  return null;
end $$;
create trigger c_sesudah after insert or update on transaksi_perbekalan for each row execute function app.trg_bekal_sesudah();

create function app.trg_bekal_detail() returns trigger language plpgsql security definer set search_path = public as $$
declare b barang_perbekalan%rowtype; h transaksi_perbekalan%rowtype;
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from transaksi_perbekalan where id = old.transaksi_perbekalan_id and deleted_at is null) then
      update barang_perbekalan set stok = stok + old.qty where id = old.barang_id;
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then raise exception 'Detail tidak boleh diubah; hapus transaksi lalu input ulang' using errcode = 'SL002'; end if;
  select * into h from transaksi_perbekalan where id = new.transaksi_perbekalan_id;
  select * into b from barang_perbekalan where id = new.barang_id for update;
  if b.id is null or b.spbu_id <> h.spbu_id then raise exception 'Barang tidak tersedia di SPBU ini' using errcode = 'SL002'; end if;
  if b.stok < new.qty then
    raise exception 'Stok % tidak cukup (sisa %)', b.nama, b.stok using errcode = 'SL002';
  end if;
  update barang_perbekalan set stok = stok - new.qty where id = b.id;
  new.harga_satuan := b.harga_jual;
  new.subtotal_rp := round(new.qty * b.harga_jual);
  return new;
end $$;
create trigger b_stok before insert or update or delete on transaksi_perbekalan_detail
  for each row execute function app.trg_bekal_detail();

create function app.trg_bekal_detail_sesudah() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update transaksi_perbekalan set updated_at = now()
    where id = coalesce(new.transaksi_perbekalan_id, old.transaksi_perbekalan_id) and deleted_at is null;
  return null;
end $$;
create trigger c_total after insert or delete on transaksi_perbekalan_detail
  for each row execute function app.trg_bekal_detail_sesudah();

-- ============ OLAHAN (aturan 17) ============
create function app.trg_produksi() returns trigger language plpgsql security definer set search_path = public as $$
declare v_lama numeric := 0; v_baru numeric := 0;
begin
  if tg_op <> 'INSERT' and old.deleted_at is null then v_lama := old.hasil_kg; end if;
  if tg_op <> 'DELETE' and new.deleted_at is null then v_baru := new.hasil_kg; end if;
  if v_lama <> 0 then
    update produk_olahan set stok_kg = greatest(0, stok_kg - v_lama) where id = old.produk_olahan_id;
  end if;
  if v_baru <> 0 then
    update produk_olahan set stok_kg = stok_kg + v_baru where id = new.produk_olahan_id;
  end if;
  return null;
end $$;
create trigger c_stok after insert or update or delete on produksi_olahan for each row execute function app.trg_produksi();

create function app.trg_jual() returns trigger language plpgsql security definer set search_path = public as $$
declare v_stok numeric;
begin
  if tg_op <> 'INSERT' and old.deleted_at is null then
    update produk_olahan set stok_kg = stok_kg + old.qty_kg where id = old.produk_olahan_id;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.total_rp := round(new.qty_kg * new.harga_per_kg);
  if new.deleted_at is null then
    select stok_kg into v_stok from produk_olahan where id = new.produk_olahan_id for update;
    if v_stok < new.qty_kg then
      raise exception 'Stok produk olahan tidak cukup (sisa % kg)', v_stok using errcode = 'SL002';
    end if;
    update produk_olahan set stok_kg = stok_kg - new.qty_kg where id = new.produk_olahan_id;
  end if;
  return new;
end $$;
create trigger c_stok before insert or update or delete on penjualan_olahan for each row execute function app.trg_jual();

-- ============ VERIFIKASI NELAYAN ============
create function app.trg_nelayan_status() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if app.peran() = 'fasilitator' then
    if tg_op = 'UPDATE' then
      if new.status_verifikasi is distinct from old.status_verifikasi and new.status_verifikasi <> 'menunggu' then
        raise exception 'Fasilitator tidak boleh mengubah status verifikasi' using errcode = '42501';
      end if;
      if new.catatan_verifikasi is distinct from old.catatan_verifikasi then
        raise exception 'Fasilitator tidak boleh mengubah catatan verifikasi' using errcode = '42501';
      end if;
    end if;
    -- Aturan 12: data dari fasilitator selalu menunggu verifikasi dinas
    new.status_verifikasi := 'menunggu';
  end if;
  return new;
end $$;
create trigger b_status before insert or update on nelayan for each row execute function app.trg_nelayan_status();

-- Perubahan kapal oleh fasilitator juga mengembalikan nelayan ke "menunggu"
create function app.trg_kapal_fasilitator() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if app.peran() = 'fasilitator' then
    update nelayan set status_verifikasi = 'menunggu' where id = new.nelayan_id;
  end if;
  return null;
end $$;
create trigger c_fasilitator after insert or update on kapal for each row execute function app.trg_kapal_fasilitator();

-- ============ AUDIT ============
create function app.trg_audit() returns trigger language plpgsql security definer set search_path = public as $$
declare v_lama jsonb; v_baru jsonb;
begin
  if tg_op <> 'INSERT' then v_lama := to_jsonb(old) - 'nik_hash'; end if;
  if tg_op <> 'DELETE' then v_baru := to_jsonb(new) - 'nik_hash'; end if;
  if tg_op = 'UPDATE' and (v_lama - 'updated_at' - 'last_sync_at') = (v_baru - 'updated_at' - 'last_sync_at') then
    return null;
  end if;
  insert into audit_log (user_id, aksi, tabel, record_id, data_lama, data_baru)
  values (app.uid(),
          case when tg_op = 'UPDATE' and v_lama->>'deleted_at' is null and v_baru->>'deleted_at' is not null then 'delete'
               else lower(tg_op) end,
          tg_table_name, coalesce(v_baru->>'id', v_lama->>'id')::uuid, v_lama, v_baru);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','nelayan','kapal','surat_rekomendasi','harga_ikan','harga_bbm',
    'barang_perbekalan','produk_olahan','penerimaan_bbm','transaksi_bbm','rencana_melaut','pembelian_ikan',
    'transaksi_perbekalan','produksi_olahan','penjualan_olahan','bon_nelayan','temuan_verifikasi'] loop
    execute format('create trigger y_audit after insert or update or delete on %I for each row execute function app.trg_audit()', t);
  end loop;
end $$;

create function app.trg_audit_import() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (user_id, aksi, tabel, record_id, data_baru)
  values (app.uid(), 'import', 'import_batch', new.id, to_jsonb(new) - 'log_error');
  return null;
end $$;
create trigger y_audit after insert on import_batch for each row execute function app.trg_audit_import();

create function app.trg_audit_login() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.last_sign_in_at is distinct from old.last_sign_in_at then
    insert into public.audit_log (user_id, aksi, tabel, record_id) values (new.id, 'login', 'auth.users', new.id);
  end if;
  return null;
end $$;
create trigger silanko_login after update on auth.users for each row execute function app.trg_audit_login();
