// Daftar + form tambah/ubah untuk tabel sederhana (React Hook Form + Zod).
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Tabel, type Kolom } from './Tabel'
import { Bidang, Kartu, Keadaan, useAksi, useData } from './ui'
import { ok, supabase } from '../lib/supabase'
import { Modal, tanya } from './Dialog'

export interface Isian {
  k: string
  label: string
  jenis?: 'teks' | 'angka' | 'tanggal' | 'pilihan' | 'centang'
  opsi?: { v: string; t: string }[]
  wajib?: boolean
  bawaan?: unknown
  /** hanya diisi saat menambah */
  tetap?: boolean
}

function skema(isian: Isian[]) {
  const bentuk: Record<string, z.ZodTypeAny> = {}
  for (const f of isian) {
    const wajib = f.wajib !== false
    if (f.jenis === 'centang') bentuk[f.k] = z.boolean()
    else if (f.jenis === 'angka')
      bentuk[f.k] = z.preprocess(
        (v) => (v === '' || v === null || v === undefined ? (wajib ? undefined : null) : Number(String(v).replace(',', '.'))),
        wajib ? z.number({ required_error: 'Wajib diisi', invalid_type_error: 'Harus angka' }).min(0, 'Minimal 0')
          : z.number().min(0).nullable(),
      )
    else bentuk[f.k] = wajib ? z.string().min(1, 'Wajib diisi') : z.preprocess((v) => (v === '' ? null : v), z.string().nullable())
  }
  return z.object(bentuk)
}

export function FormIsian({ isian, awal, simpan, batal, labelSimpan = 'Simpan' }: {
  isian: Isian[]; awal?: Record<string, any>; simpan: (v: Record<string, any>) => Promise<unknown>; batal?: () => void; labelSimpan?: string
}) {
  const bawaan = Object.fromEntries(isian.map((f) => [f.k, awal?.[f.k] ?? f.bawaan ?? (f.jenis === 'centang' ? true : '')]))
  const { register, handleSubmit, reset, formState: { errors } } = useForm<any>({ resolver: zodResolver(skema(isian)), defaultValues: bawaan })
  const aksi = useAksi()
  return (
    <form className="space-y-3" noValidate
      onSubmit={handleSubmit((v) => aksi.jalankan(async () => { await simpan(v); if (!awal) reset(bawaan) }, 'Tersimpan.'))}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {isian.filter((f) => !(f.tetap && awal)).map((f) => (
          <Bidang key={f.k} label={f.label + (f.wajib === false ? ' (opsional)' : '')} galat={errors[f.k]?.message as string}>
            {f.jenis === 'pilihan' ? (
              <select className="input" {...register(f.k)}>
                <option value="">— pilih —</option>
                {f.opsi?.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
              </select>
            ) : f.jenis === 'centang' ? (
              <input type="checkbox" className="size-7 accent-navy" {...register(f.k)} />
            ) : (
              <input className="input" type={f.jenis === 'tanggal' ? 'date' : 'text'}
                inputMode={f.jenis === 'angka' ? 'decimal' : undefined} {...register(f.k)} />
            )}
          </Bidang>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn-utama" disabled={aksi.sibuk}>{labelSimpan}</button>
        {batal && <button type="button" className="btn-garis" onClick={batal}>Batal</button>}
      </div>
    </form>
  )
}

export interface OpsiCrud {
  judul: string
  tabel: string
  kolom: Kolom[]
  isian: Isian[]
  muat?: () => any
  tambahan?: Record<string, unknown>
  bisaTambah?: boolean
  bisaUbah?: boolean
  /** soft delete lewat RPC hapus_transaksi (wajib alasan) */
  bisaHapus?: boolean
  setelahSimpan?: () => void
}

export function Crud({ judul, tabel, kolom, isian, muat, tambahan, bisaTambah = true, bisaUbah = true, bisaHapus, setelahSimpan }: OpsiCrud) {
  const d = useData<any[]>(() => ok(muat ? muat() : supabase.from(tabel).select('*').limit(1000)), [tabel])
  const [edit, setEdit] = useState<any>(null)
  const aksi = useAksi()

  const simpan = async (v: Record<string, any>) => {
    if (edit?.id) {
      const ubah = Object.fromEntries(isian.filter((f) => !f.tetap).map((f) => [f.k, v[f.k]]))
      const r = await ok<any[]>(supabase.from(tabel).update(ubah).eq('id', edit.id).select('id'))
      if (!r.length) throw new Error('Anda tidak berhak mengubah data ini.')
    } else {
      await ok(supabase.from(tabel).insert({ ...tambahan, ...v }))
    }
    setEdit(null)
    d.muatUlang()
    setelahSimpan?.()
  }

  const hapus = async (baris: any) => {
    const alasan = await tanya({ judul: 'Hapus data ini?', label: 'Alasan penghapusan', ya: 'Hapus', bahaya: true })
    if (alasan === null) return
    void aksi.jalankan(async () => {
      await ok(supabase.rpc('hapus_transaksi', { p_tabel: tabel, p_id: baris.id, p_alasan: alasan }))
      d.muatUlang()
    }, 'Data dihapus.')
  }

  const kolomAksi: Kolom[] = bisaUbah || bisaHapus ? [{
    k: '_aksi', judul: '', sel: (r) => (
      <div className="flex gap-1">
        {bisaUbah && <button className="btn-garis" onClick={() => setEdit(r)}>Ubah</button>}
        {bisaHapus && <button className="btn-garis text-red-700" onClick={() => void hapus(r)}>Hapus</button>}
      </div>
    ),
  }] : []

  return (
    <Kartu judul={judul} aksi={bisaTambah && <button className="btn-utama" onClick={() => setEdit({})}>+ Tambah</button>}>
      {edit && (
        <Modal judul={`${edit.id ? 'Ubah' : 'Tambah'}: ${judul}`} tutup={() => setEdit(null)}>
          <FormIsian key={edit.id ?? 'baru'} isian={isian} awal={edit.id ? edit : undefined} simpan={simpan} batal={() => setEdit(null)} />
        </Modal>
      )}
      <Keadaan {...d} />
      {d.data && <Tabel data={d.data} kolom={[...kolom, ...kolomAksi]} />}
    </Kartu>
  )
}
