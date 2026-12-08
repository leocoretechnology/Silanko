import { useState, type ReactNode } from 'react'
import { Inbox, Search } from 'lucide-react'
import {
  flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
  type SortingState,
} from '@tanstack/react-table'

export interface Kolom<T = any> { k: string; judul: string; sel?: (baris: T) => ReactNode; kanan?: boolean }

// Kolom berteks panjang boleh membungkus; lainnya satu baris (tabel bisa digeser)
const PANJANG = ['deskripsi', 'uraian', 'catatan', 'alasan', 'galat', 'urut', 'alasan_override']

// Kolom nama orang diberi inisial berwarna agar baris mudah dipindai
const ORANG = ['nama', 'nelayan', 'pengguna']
const NADA = ['bg-sky-100 text-sky-800', 'bg-teal-100 text-teal-800', 'bg-indigo-100 text-indigo-800', 'bg-amber-100 text-amber-800', 'bg-rose-100 text-rose-800']

function DenganInisial({ nama, children }: { nama: unknown; children: ReactNode }) {
  if (typeof nama !== 'string' || !nama.trim()) return <>{children}</>
  const inisial = nama.trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase()
  const nada = NADA[[...nama].reduce((a, c) => a + c.charCodeAt(0), 0) % NADA.length]
  return (
    <span className="flex items-center gap-2.5 font-semibold text-navy">
      <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${nada}`}>{inisial}</span>
      <span>{children}</span>
    </span>
  )
}

export function Tabel<T extends Record<string, any>>({ data, kolom, cari = true, kosong = 'Belum ada data.' }:
  { data: T[]; kolom: Kolom<T>[]; cari?: boolean; kosong?: string }) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [filter, setFilter] = useState('')
  const t = useReactTable({
    data,
    columns: kolom.map((c) => ({
      id: c.k,
      header: c.judul,
      accessorFn: (r: T) => r[c.k] ?? '',
      cell: (i: any) => {
        const isi = c.sel ? c.sel(i.row.original) : String(i.row.original[c.k] ?? '-')
        // Inisial hanya di tabel yang tidak terlalu lebar, supaya tombol aksi tidak terdorong keluar layar
        return ORANG.includes(c.k) && kolom.length <= 7 ? <DenganInisial nama={i.row.original[c.k]}>{isi}</DenganInisial> : isi
      },
      meta: { kanan: c.kanan },
    })),
    state: { sorting, globalFilter: filter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setFilter,
    globalFilterFn: 'includesString',
    getColumnCanGlobalFilter: () => true,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 15 } },
    autoResetPageIndex: false,
  })
  const kanan = (m: unknown) => ((m as { kanan?: boolean })?.kanan ? 'text-right tabular-nums' : 'text-left')
  const halaman = t.getPageCount()

  return (
    <div className="space-y-2">
      {cari && data.length > 5 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input className="input rounded-full bg-slate-50 pl-10" placeholder="Cari…" aria-label="Cari di tabel" value={filter}
              onChange={(e) => { setFilter(e.target.value); t.setPageIndex(0) }} />
          </div>
          <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800">{t.getFilteredRowModel().rows.length} baris</span>
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-slate-200/80">
        <table className="w-full text-sm">
          <thead>
            {t.getHeaderGroups().map((g) => (
              <tr key={g.id} className="bg-navy text-xs tracking-wide text-slate-200 uppercase">
                {g.headers.map((h) => (
                  <th key={h.id} className={`px-2.5 py-3 whitespace-nowrap ${kanan(h.column.columnDef.meta)}`}>
                    <button type="button" className="font-semibold uppercase" onClick={h.column.getToggleSortingHandler()}>
                      {flexRender(h.column.columnDef.header, h.getContext())}
                      {{ asc: ' ↑', desc: ' ↓' }[h.column.getIsSorted() as string] ?? ''}
                    </button>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {t.getRowModel().rows.map((r) => (
              <tr key={r.id} className="border-b border-slate-100 align-middle transition-colors last:border-0 even:bg-slate-50/60 hover:bg-sky-50">
                {r.getVisibleCells().map((c) => (
                  <td key={c.id} className={`px-2.5 py-2.5 ${PANJANG.includes(c.column.id) ? 'min-w-64' : 'whitespace-nowrap'} [&_.btn-garis]:border-transparent [&_.btn-garis]:bg-sky-100/70 [&_.btn-garis]:px-2.5 [&_.btn-garis]:text-xs [&_.btn-garis]:text-sky-900 [&_.btn-garis]:shadow-none [&_.btn-garis:hover]:bg-sky-200 [&_.btn-garis.text-red-700]:bg-red-50 [&_.btn-garis.text-red-700]:text-red-700 [&_.btn-garis.text-red-700:hover]:bg-red-100 ${kanan(c.column.columnDef.meta)}`}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!t.getRowModel().rows.length && (
        <div className="flex flex-col items-center gap-2 py-8 text-sm text-slate-500">
          <span className="flex size-14 items-center justify-center rounded-full bg-sky-50 text-sky-600"><Inbox className="size-7" aria-hidden /></span>
          {kosong}
        </div>
      )}
      {halaman > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button className="btn-garis" disabled={!t.getCanPreviousPage()} onClick={() => t.previousPage()}>Sebelumnya</button>
          <span>{t.getState().pagination.pageIndex + 1} / {halaman}</span>
          <button className="btn-garis" disabled={!t.getCanNextPage()} onClick={() => t.nextPage()}>Berikutnya</button>
        </div>
      )}
    </div>
  )
}
