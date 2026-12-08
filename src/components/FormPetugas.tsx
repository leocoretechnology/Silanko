// Potongan tampilan bersama untuk form transaksi petugas.
import type { InputHTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Ombak } from './Ombak'

export function KepalaForm({ judul, ket, ikon: Ikon, warna }: { judul: string; ket: string; ikon: LucideIcon; warna: string }) {
  return (
    <div className="laut relative flex items-center gap-4 overflow-hidden rounded-3xl p-4 text-white shadow-angkat">
      <Ombak />
      <span className={`relative flex size-14 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br shadow-lg ${warna}`}>
        <Ikon className="size-7" aria-hidden />
      </span>
      <div className="relative">
        <h1 className="text-2xl font-extrabold tracking-tight">{judul}</h1>
        <p className="text-sm text-sky-100">{ket}</p>
      </div>
    </div>
  )
}

/** Pilihan sekali ketuk (radio) pengganti dropdown pendek */
export function Pilihan({ label, opsi, input }: {
  label: string
  opsi: readonly (readonly [nilai: string, teks: string, ikon?: LucideIcon])[]
  input: (nilai: string) => InputHTMLAttributes<HTMLInputElement>
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {opsi.map(([nilai, teks, Ikon]) => (
          <label key={nilai} className="flex min-h-12 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-slate-200 bg-white px-1 py-2 text-center text-sm leading-tight font-semibold text-slate-600 transition-all has-checked:border-sky-600 has-checked:bg-sky-50 has-checked:text-navy has-checked:shadow-kartu has-focus-visible:outline-3 has-focus-visible:outline-sky-500 active:scale-[0.97]">
            <input type="radio" className="sr-only" value={nilai} {...input(nilai)} />
            {Ikon && <Ikon className="size-5" aria-hidden />}
            {teks}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Kartu gelap berisi angka utama sebelum menyimpan */
export function KartuTotal({ label, nilai, children }: { label: string; nilai: string; children?: ReactNode }) {
  return (
    <div className="laut rounded-2xl p-4 text-white">
      <div className="text-sm text-sky-200">{label}</div>
      <div className="text-3xl font-extrabold tracking-tight text-amber-300 tabular-nums">{nilai}</div>
      {children && <div className="mt-2 border-t border-white/15 pt-2 text-sm text-sky-100">{children}</div>}
    </div>
  )
}
