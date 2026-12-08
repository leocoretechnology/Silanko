import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { notif } from './Dialog'

export function Kartu({ judul, aksi, children, className = '' }: { judul?: ReactNode; aksi?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`kartu sm:p-5 ${className}`}>
      {(judul || aksi) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2.5 text-base font-bold tracking-tight text-navy">{judul && <span aria-hidden className="h-4 w-1 rounded-full bg-linear-to-b from-sky-500 to-teal-500" />}{judul}</h2>
          {aksi}
        </div>
      )}
      {children}
    </section>
  )
}

export function Bidang({ label, galat, children }: { label: string; galat?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
      {galat && <span className="mt-1 block text-sm font-medium text-red-700">{galat}</span>}
    </label>
  )
}

const WARNA_PESAN = {
  galat: 'border-red-600 bg-red-50 text-red-900',
  awas: 'border-amber-500 bg-amber-50 text-amber-950',
  sukses: 'border-emerald-600 bg-emerald-50 text-emerald-900',
  info: 'border-slate-400 bg-slate-50 text-slate-800',
}
export function Pesan({ jenis = 'info', children }: { jenis?: keyof typeof WARNA_PESAN; children: ReactNode }) {
  if (!children) return null
  return <div role={jenis === 'galat' ? 'alert' : 'status'} className={`rounded-xl border-l-4 p-3 text-sm font-medium ${WARNA_PESAN[jenis]}`}>{children}</div>
}

const WARNA_STATUS: Record<string, string> = {
  terverifikasi: 'bg-emerald-100 text-emerald-900', aktif: 'bg-emerald-100 text-emerald-900', synced: 'bg-emerald-100 text-emerald-900',
  selesai: 'bg-emerald-100 text-emerald-900', valid: 'bg-emerald-100 text-emerald-900', disetujui: 'bg-emerald-100 text-emerald-900',
  menunggu: 'bg-sky-100 text-sky-900', pending: 'bg-amber-100 text-amber-900', perlu_cek: 'bg-amber-100 text-amber-900',
  terbuka: 'bg-amber-100 text-amber-900', conflict: 'bg-amber-100 text-amber-900', override: 'bg-amber-100 text-amber-900',
  ditolak: 'bg-red-100 text-red-900', rejected: 'bg-red-100 text-red-900', dicabut: 'bg-red-100 text-red-900',
}
const LABEL_STATUS: Record<string, string> = {
  synced: 'Tersinkron', pending: 'Menunggu sinkron', rejected: 'Ditolak', conflict: 'Konflik', perlu_cek: 'Perlu cek',
}
export const labelDari = (s: string) => LABEL_STATUS[s] ?? s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
export const Lencana = ({ status }: { status: string }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap before:size-1.5 before:rounded-full before:bg-current ${WARNA_STATUS[status] ?? 'bg-slate-200 text-slate-800'}`}>
    {labelDari(status)}
  </span>
)

export function Kpi({ label, nilai, ket, ikon: Ikon }: { label: string; nilai: ReactNode; ket?: ReactNode; ikon?: LucideIcon }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl bg-linear-to-br p-3.5 text-white sm:p-5 shadow-angkat transition-transform duration-200 hover:-translate-y-1 [&:nth-child(3n+1)]:from-sky-700 [&:nth-child(3n+1)]:to-blue-900 [&:nth-child(3n+2)]:from-teal-700 [&:nth-child(3n+2)]:to-emerald-900 [&:nth-child(3n)]:from-indigo-600 [&:nth-child(3n)]:to-violet-900">
      <span aria-hidden className="absolute -top-12 -right-10 size-36 rounded-full bg-white/10 transition-transform duration-300 group-hover:scale-125" />
      <span aria-hidden className="absolute -right-2 -bottom-14 size-28 rounded-full bg-white/6" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold tracking-wide text-white/85 uppercase">{label}</div>
          <div className="mt-2 text-lg font-extrabold tracking-tight break-words tabular-nums sm:text-2xl xl:text-3xl">{nilai}</div>
          {ket && <div className="mt-1 text-xs text-white/80">{ket}</div>}
        </div>
        {Ikon && (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/15 max-sm:hidden">
            <Ikon className="size-5" aria-hidden />
          </span>
        )}
      </div>
    </div>
  )
}

export function Progres({ nilai, maks }: { nilai: number; maks: number }) {
  const lebih = nilai > maks
  const persen = maks > 0 ? Math.min(100, (nilai / maks) * 100) : 100
  return (
    <div className="h-3 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={nilai} aria-valuemax={maks}>
      <div className={`h-full rounded-full ${lebih ? 'bg-red-600' : 'bg-emerald-600'}`} style={{ width: `${lebih ? 100 : persen}%` }} />
    </div>
  )
}

/** Muat data async dengan status */
export function useData<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>()
  const [galat, setGalat] = useState('')
  const [memuat, setMemuat] = useState(true)
  const [versi, setVersi] = useState(0)
  useEffect(() => {
    let batal = false
    setMemuat(true)
    fn()
      .then((d) => { if (!batal) { setData(d); setGalat('') } })
      .catch((e: Error) => { if (!batal) setGalat(navigator.onLine ? e.message : 'Halaman ini membutuhkan koneksi internet.') })
      .finally(() => { if (!batal) setMemuat(false) })
    return () => { batal = true }
  }, [...deps, versi])
  const muatUlang = useCallback(() => setVersi((v) => v + 1), [])
  return { data, galat, memuat, muatUlang }
}

export function Keadaan({ galat, memuat, data }: { galat: string; memuat: boolean; data?: unknown }) {
  if (galat) return <Pesan jenis="galat">{galat}</Pesan>
  if (memuat && !data) return (
    <p role="status" className="flex items-center justify-center gap-3 p-8 text-sm font-medium text-slate-500">
      <span aria-hidden className="size-5 animate-spin rounded-full border-2 border-slate-300 border-t-sky-600" />Memuat…
    </p>
  )
  return null
}

/** Jalankan aksi tombol; hasil dan galatnya tampil sebagai popup */
export function useAksi() {
  const [sibuk, setSibuk] = useState(false)
  const jalankan = async (fn: () => Promise<unknown>, pesanSukses = '') => {
    setSibuk(true)
    try { await fn(); if (pesanSukses) notif('sukses', pesanSukses); return true }
    catch (e) { notif('galat', (e as Error).message); return false }
    finally { setSibuk(false) }
  }
  return { jalankan, sibuk }
}
