import { useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Banknote, BookText, Fish, Landmark, Plus, Trash2 } from 'lucide-react'
import { KartuTotal, KepalaForm, Pilihan } from '../../components/FormPetugas'
import { z } from 'zod'
import { Bidang, Pesan, useAksi } from '../../components/ui'
import { hargaAktif, saldoBonLokal } from '../../lib/offline/master'
import { useSync } from '../../lib/sync'
import { keAngka, rp } from '../../lib/format'
import { useProfil } from '../auth/AuthProvider'
import { CariNelayan } from '../nelayan/CariNelayan'
import { butuhAlasan, dibayar, subtotal, totalIkan, validasiPotongBon } from './hitung'

const positif = (pesan: string) => z.string().refine((s) => keAngka(s) > 0, pesan)
const skema = z.object({
  baris: z.array(z.object({
    jenis_ikan: z.string().min(1, 'Pilih jenis'),
    grade: z.enum(['A', 'B', 'C']),
    berat_kg: positif('Isi berat'),
    harga: positif('Isi harga'),
    alasan_harga: z.string(),
  })).min(1),
  metode: z.enum(['tunai', 'potong_bon', 'transfer']),
  potongan: z.string(),
})
type Nilai = z.infer<typeof skema>
const BARIS_KOSONG = { jenis_ikan: '', grade: 'A' as const, berat_kg: '', harga: '', alasan_harga: '' }

export function FormIkan() {
  const profil = useProfil()
  const { master, antrean, tambah } = useSync()
  const [nelayanId, setNelayan] = useState('')
  const aksi = useAksi()
  const { register, control, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm<Nilai>({
    resolver: zodResolver(skema), defaultValues: { baris: [BARIS_KOSONG], metode: 'tunai', potongan: '' },
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'baris' })
  const isi = watch()

  const hargaSpbu = master?.hargaIkan.filter((h) => h.spbu_id === profil.spbu_id) ?? []
  const jenis = [...new Set<string>(hargaSpbu.map((h) => h.jenis_ikan))].sort()
  const aktif = (j: string, g: string) => {
    const h = hargaAktif<any>(hargaSpbu, (x) => x.jenis_ikan === j && x.grade === g)
    return h ? Number(h.harga_per_kg) : undefined
  }
  const isiHarga = (i: number, j: string, g: string) => setValue(`baris.${i}.harga`, String(aktif(j, g) ?? ''))

  const rinci = isi.baris.map((b) => ({
    jenis_ikan: b.jenis_ikan, grade: b.grade, berat_kg: keAngka(b.berat_kg) || 0, harga_per_kg: keAngka(b.harga) || 0,
    alasan_harga: b.alasan_harga,
  }))
  const total = totalIkan(rinci)
  const saldo = master && nelayanId ? saldoBonLokal(master, antrean, nelayanId) : 0
  const potongan = isi.metode === 'potong_bon' ? keAngka(isi.potongan) || 0 : 0
  const galatBon = validasiPotongBon(isi.metode, potongan, saldo, total)

  const simpan = handleSubmit(() => aksi.jalankan(async () => {
    const tanpaAlasan = rinci.find((r) => butuhAlasan(r.harga_per_kg, aktif(r.jenis_ikan, r.grade)) && !r.alasan_harga.trim())
    if (tanpaAlasan) throw new Error(`Isi alasan selisih harga ${tanpaAlasan.jenis_ikan}.`)
    if (galatBon) throw new Error(galatBon)
    const nama = master!.nelayan.find((n) => n.id === nelayanId)!.nama
    await tambah('pembelian_ikan', {
      spbu_id: profil.spbu_id, nelayan_id: nelayanId, waktu_transaksi: new Date().toISOString(),
      metode_bayar: isi.metode, potongan_bon_rp: potongan, total_rp: total, detail: rinci,
    }, `Ikan ${rinci.reduce((a, r) => a + r.berat_kg, 0)} kg · ${nama} · ${rp(total)}`)
    reset()
    setNelayan('')
  }, `Tersimpan. Dibayarkan ${rp(dibayar(total, isi.metode, potongan))}.`))

  return (
    <div className="space-y-3">
      <KepalaForm judul="Setor Ikan" ket="Timbang dan bayar hasil tangkapan" ikon={Fish} warna="from-teal-500 to-emerald-700" />
      <CariNelayan nilai={nelayanId} pilih={setNelayan} />
      {nelayanId && (
        <form className="space-y-3" onSubmit={simpan} noValidate>
          {fields.map((f, i) => {
            const b = isi.baris[i]
            const acuan = aktif(b.jenis_ikan, b.grade)
            const g = errors.baris?.[i]
            return (
              <div key={f.id} className="kartu animate-muncul space-y-3 motion-reduce:animate-none">
                <div className="flex min-h-8 items-center justify-between">
                  <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-900">Ikan {i + 1}</span>
                  {fields.length > 1 && <button type="button" className="btn-garis text-red-700" onClick={() => remove(i)}><Trash2 className="size-4" aria-hidden />Hapus</button>}
                </div>
                <Bidang label="Jenis ikan" galat={g?.jenis_ikan?.message}>
                    <select className="input" {...register(`baris.${i}.jenis_ikan`, { onChange: (e) => isiHarga(i, e.target.value, b.grade) })}>
                      <option value="">— pilih —</option>
                      {jenis.map((j) => <option key={j}>{j}</option>)}
                    </select>
                  </Bidang>
                <Pilihan label="Grade" opsi={[['A', 'A'], ['B', 'B'], ['C', 'C']]}
                  input={() => register(`baris.${i}.grade`, { onChange: (e) => isiHarga(i, b.jenis_ikan, e.target.value) })} />
                <div className="grid grid-cols-2 gap-2">
                  <Bidang label="Berat (kg)" galat={g?.berat_kg?.message}>
                    <input className="input text-xl font-bold" inputMode="decimal" placeholder="0" {...register(`baris.${i}.berat_kg`)} />
                  </Bidang>
                  <Bidang label="Harga/kg" galat={g?.harga?.message}>
                    <input className="input text-xl font-bold" inputMode="numeric" placeholder="0" {...register(`baris.${i}.harga`)} />
                  </Bidang>
                </div>
                {acuan !== undefined && butuhAlasan(keAngka(b.harga) || 0, acuan) && (
                  <Bidang label={`Alasan (selisih lebih dari 20% dari ${rp(acuan)})`}>
                    <input className="input" {...register(`baris.${i}.alasan_harga`)} />
                  </Bidang>
                )}
                <div className="flex items-center justify-between rounded-xl bg-slate-100 px-3 py-2">
                  <span className="text-sm text-slate-600">Subtotal</span><b className="text-lg text-navy tabular-nums">{rp(subtotal(rinci[i]))}</b>
                </div>
              </div>
            )
          })}
          <button type="button" className="btn-garis w-full" onClick={() => append(BARIS_KOSONG)}><Plus className="size-5" aria-hidden />Tambah jenis ikan</button>
          <div className="kartu space-y-3">
            <Pilihan label="Metode bayar" opsi={[['tunai', 'Tunai', Banknote], ['potong_bon', 'Potong bon', BookText], ['transfer', 'Transfer', Landmark]]}
              input={() => register('metode')} />
            {isi.metode === 'potong_bon' && (
              <Bidang label={`Potongan bon (saldo ${rp(saldo)})`}>
                <input className="input" inputMode="numeric" {...register('potongan')} />
              </Bidang>
            )}
            {isi.metode === 'potong_bon' && isi.potongan && <Pesan jenis="galat">{galatBon}</Pesan>}
            <KartuTotal label="Dibayarkan ke nelayan" nilai={rp(dibayar(total, isi.metode, potongan))}>Total nilai ikan {rp(total)}</KartuTotal>
            <button className="btn-utama min-h-14 w-full text-lg" disabled={aksi.sibuk}>Simpan</button>
          </div>
        </form>
      )}
    </div>
  )
}
