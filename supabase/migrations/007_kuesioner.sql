-- Jawaban kuesioner pengumpulan data (Bab 3). Diisi lewat RPC kirim_kuesioner (boleh tanpa login),
-- hanya super_admin yang dapat membaca dan menghapus. Tidak memuat NIK.

create table public.kuesioner_jawaban (
  id uuid primary key default gen_random_uuid(),
  informan text not null check (informan in ('nelayan', 'spbu', 'toko', 'pengepul', 'dinas')),
  nama_responden text,
  jawaban jsonb not null, -- [{no, pertanyaan, bagian:[{label, jawaban}]}]
  dikirim_at timestamptz not null default now()
);
create index kuesioner_jawaban_informan_idx on public.kuesioner_jawaban (informan, dikirim_at desc);

alter table public.kuesioner_jawaban enable row level security;
create policy super_semua on public.kuesioner_jawaban for all to authenticated
  using (app.peran() = 'super_admin') with check (app.peran() = 'super_admin');
grant select, delete on public.kuesioner_jawaban to authenticated;

create function public.kirim_kuesioner(p_informan text, p_nama text, p_jawaban jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_informan not in ('nelayan', 'spbu', 'toko', 'pengepul', 'dinas') then
    raise exception 'Informan tidak dikenal' using errcode = '22023';
  end if;
  if jsonb_typeof(p_jawaban) <> 'array' or jsonb_array_length(p_jawaban) > 30 or length(p_jawaban::text) > 30000 then
    raise exception 'Isi jawaban tidak valid atau terlalu besar' using errcode = '22023';
  end if;
  insert into kuesioner_jawaban (informan, nama_responden, jawaban)
    values (p_informan, left(nullif(trim(p_nama), ''), 200), p_jawaban)
    returning id into v_id;
  return v_id;
end $$;
revoke all on function public.kirim_kuesioner(text, text, jsonb) from public;
grant execute on function public.kirim_kuesioner(text, text, jsonb) to anon, authenticated;
