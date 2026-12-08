import { useId } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Kartu } from '../../components/ui'
import { angka } from '../../lib/format'

// Palet tervalidasi (aman buta warna), urutan tetap
export const WARNA = ['#2a78d6', '#eb6834']

interface Seri { k: string; nama: string }
export function Grafik({ judul, data, x, seri, garis, satuan = '', ket }:
  { judul: string; data: Record<string, any>[]; x: string; seri: Seri[]; garis?: boolean; satuan?: string; ket?: string }) {
  const nilai = (v: unknown) => (v === null || v === undefined ? '-' : `${angka(v)} ${satuan}`.trim())
  const C = garis ? LineChart : BarChart
  const id = useId().replace(/:/g, '')
  return (
    <Kartu judul={judul}>
      {ket && <p className="mb-2 text-xs text-slate-600">{ket}</p>}
      {data.length === 0 ? <p className="text-slate-600">Belum ada data.</p> : (
        <>
          <div className="h-64">
            <ResponsiveContainer>
              <C data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
                <defs>
                  {WARNA.map((w, i) => (
                    <linearGradient key={w} id={`${id}-${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={w} />
                      <stop offset="100%" stopColor={w} stopOpacity={0.55} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="4 4" />
                <XAxis dataKey={x} tick={{ fontSize: 12, fill: '#475569' }} tickLine={false} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} tickLine={false} axisLine={false} width={52} tickFormatter={(v) => angka(v)} />
                <Tooltip formatter={(v: unknown) => nilai(v)} cursor={garis ? { stroke: '#cbd5e1' } : { fill: '#0f214208' }}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', boxShadow: '0 12px 28px -12px rgb(15 33 66 / 0.3)', fontSize: 13 }} />
                {seri.length > 1 && <Legend iconType="circle" payload={seri.map((s, i) => ({ value: s.nama, type: 'circle' as const, color: WARNA[i] }))} formatter={(v) => <span className="text-slate-700">{v}</span>} />}
                {seri.map((s, i) => garis
                  ? <Line key={s.k} dataKey={s.k} name={s.nama} stroke={WARNA[i]} strokeWidth={2} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
                  : <Bar key={s.k} dataKey={s.k} name={s.nama} fill={`url(#${id}-${i})`} color={WARNA[i]} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />)}
              </C>
            </ResponsiveContainer>
          </div>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer py-2 font-semibold text-navy">Lihat sebagai tabel</summary>
            <div className="max-h-56 overflow-auto">
              <table className="w-full">
                <thead><tr><th className="text-left">Kategori</th>{seri.map((s) => <th key={s.k} className="text-right">{s.nama}</th>)}</tr></thead>
                <tbody>
                  {data.map((d, i) => (
                    <tr key={i} className="border-t border-slate-200">
                      <td>{String(d[x])}</td>
                      {seri.map((s) => <td key={s.k} className="text-right tabular-nums">{nilai(d[s.k])}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </Kartu>
  )
}

/** Jumlahkan nilai per kunci, urut menurut kunci */
export function kelompokkan<T>(data: T[], kunci: (d: T) => string, nilai: (d: T) => number) {
  const m = new Map<string, number>()
  for (const d of data) m.set(kunci(d), (m.get(kunci(d)) ?? 0) + nilai(d))
  return [...m].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => ({ k, v: Math.round(v * 100) / 100 }))
}
