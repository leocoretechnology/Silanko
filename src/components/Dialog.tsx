// Semua popup aplikasi: Modal untuk form/rincian, konfirmasi(), tanya(), dan notif().
// Memakai <dialog> bawaan: fokus terkunci di popup, tombol Esc menutup, popup bisa bertumpuk.
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import { CircleCheck, CircleHelp, CircleX, PencilLine, TriangleAlert, X, type LucideIcon } from 'lucide-react'

function Dasar({ children, tutup, label, lebar = 'max-w-md' }: { children: ReactNode; tutup: () => void; label: string; lebar?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    d.querySelector<HTMLElement>('[data-fokus]')?.focus()
  }, [])
  return (
    <dialog ref={ref} aria-label={label}
      // cek target: popup anak tidak boleh ikut menutup popup induk
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); tutup() } }}
      onClose={(e) => { if (e.target === e.currentTarget) tutup() }}
      className={`m-auto max-h-[90vh] w-[calc(100%-1.5rem)] animate-muncul overflow-y-auto rounded-3xl bg-white p-0 text-left text-base font-normal whitespace-normal text-slate-800 shadow-2xl backdrop:bg-slate-900/60 backdrop:backdrop-blur-sm motion-reduce:animate-none ${lebar}`}>
      {children}
    </dialog>
  )
}

/** Popup berisi form atau rincian. Klik di luar tidak menutup, supaya isian tidak hilang. */
export function Modal({ judul, tutup, children, lebar = 'max-w-3xl' }: { judul: string; tutup: () => void; children: ReactNode; lebar?: string }) {
  return (
    <Dasar label={judul} tutup={tutup} lebar={lebar}>
      <div className="laut sticky top-0 z-10 flex items-center justify-between gap-3 py-3 pr-3 pl-5 text-white">
        <h2 className="text-lg font-bold tracking-tight">{judul}</h2>
        <button type="button" className="flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-white/15" aria-label="Tutup" onClick={tutup}><X className="size-5" /></button>
      </div>
      <div className="space-y-3 p-4 sm:p-5">{children}</div>
    </Dasar>
  )
}

interface Tanya {
  judul: string
  pesan?: string
  ya?: string
  bahaya?: boolean
  /** ada label = popup meminta isian */
  label?: string
  wajib?: boolean
  rahasia?: boolean
}
type Item = { id: number } & (
  | { jenis: 'tanya'; opsi: Tanya; jawab: (v: string | null) => void }
  | { jenis: 'sukses' | 'galat'; teks: string }
)

let antre: Item[] = []
let nomor = 0
const pendengar = new Set<() => void>()
const atur = (baru: Item[]) => { antre = baru; pendengar.forEach((f) => f()) }
const buang = (id: number) => atur(antre.filter((i) => i.id !== id))

const minta = (opsi: Tanya) => new Promise<string | null>((jawab) => atur([...antre, { id: ++nomor, jenis: 'tanya', opsi, jawab }]))
export const konfirmasi = async (opsi: Omit<Tanya, 'label' | 'wajib' | 'rahasia'>) => (await minta(opsi)) !== null
/** Hasil null berarti dibatalkan */
export const tanya = (opsi: Tanya & { label: string }) => minta({ wajib: true, ...opsi })
export const notif = (jenis: 'sukses' | 'galat', teks: string) => atur([...antre, { id: ++nomor, jenis, teks }])

function Ikon({ ikon: I, warna }: { ikon: LucideIcon; warna: string }) {
  return <span className={`mx-auto flex size-16 items-center justify-center rounded-full ${warna}`}><I className="size-8" aria-hidden /></span>
}

function PopupTanya({ item }: { item: Extract<Item, { jenis: 'tanya' }> }) {
  const { opsi } = item
  const [isi, setIsi] = useState('')
  const [galat, setGalat] = useState('')
  const selesai = (v: string | null) => { buang(item.id); item.jawab(v) }
  const kirim = (e: FormEvent) => {
    e.preventDefault()
    if (opsi.label && opsi.wajib && !isi.trim()) return setGalat('Wajib diisi.')
    selesai(isi)
  }
  return (
    <Dasar label={opsi.judul} tutup={() => selesai(null)}>
      <form onSubmit={kirim} className="space-y-4 p-6 text-center" noValidate>
        <Ikon ikon={opsi.bahaya ? TriangleAlert : opsi.label ? PencilLine : CircleHelp} warna={opsi.bahaya ? 'bg-red-50 text-red-600' : 'bg-sky-50 text-sky-600'} />
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy">{opsi.judul}</h2>
          {opsi.pesan && <p className="mt-1 text-sm text-slate-600">{opsi.pesan}</p>}
        </div>
        {opsi.label && (
          <label className="block text-left">
            <span className="mb-1 block text-sm font-semibold">{opsi.label}{!opsi.wajib && ' (opsional)'}</span>
            <input data-fokus className="input" type={opsi.rahasia ? 'password' : 'text'} autoComplete={opsi.rahasia ? 'new-password' : 'off'}
              value={isi} onChange={(e) => { setIsi(e.target.value); setGalat('') }} />
            {galat && <span role="alert" className="mt-1 block text-sm font-medium text-red-700">{galat}</span>}
          </label>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-garis" data-fokus={opsi.label ? undefined : true} onClick={() => selesai(null)}>Batal</button>
          <button className={opsi.bahaya ? 'btn-bahaya' : 'btn-utama'}>{opsi.ya ?? 'Ya'}</button>
        </div>
      </form>
    </Dasar>
  )
}

function PopupHasil({ item }: { item: Extract<Item, { jenis: 'sukses' | 'galat' }> }) {
  const sukses = item.jenis === 'sukses'
  // Berhasil menutup sendiri; galat menunggu ditutup pengguna
  useEffect(() => {
    if (!sukses) return
    const t = setTimeout(() => buang(item.id), 2500)
    return () => clearTimeout(t)
  }, [item.id, sukses])
  return (
    <Dasar label={sukses ? 'Berhasil' : 'Gagal'} tutup={() => buang(item.id)} lebar="max-w-sm">
      <div role={sukses ? 'status' : 'alert'} className="space-y-4 p-6 text-center">
        <Ikon ikon={sukses ? CircleCheck : CircleX} warna={sukses ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'} />
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy">{sukses ? 'Berhasil' : 'Gagal'}</h2>
          <p className="mt-1 text-sm text-slate-600">{item.teks}</p>
        </div>
        <button data-fokus type="button" className="btn-utama w-full" onClick={() => buang(item.id)}>OK</button>
      </div>
    </Dasar>
  )
}

/** Pasang sekali di akar aplikasi */
export function PenampungDialog() {
  const daftar = useSyncExternalStore((f) => { pendengar.add(f); return () => void pendengar.delete(f) }, () => antre)
  return <>{daftar.map((i) => (i.jenis === 'tanya' ? <PopupTanya key={i.id} item={i} /> : <PopupHasil key={i.id} item={i} />))}</>
}
