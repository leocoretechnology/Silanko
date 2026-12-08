const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

export const angka = (n: unknown) => (n === null || n === undefined || n === '' ? '-' : nf.format(Number(n)))
export const rp = (n: unknown) => (Number(n) < 0 ? '-Rp ' : 'Rp ') + nf.format(Math.round(Math.abs(Number(n ?? 0))))
export const liter = (n: unknown) => angka(n) + ' L'
export const kg = (n: unknown) => angka(n) + ' kg'

export function tanggal(w: string | Date | null | undefined) {
  if (!w) return '-'
  const s = typeof w === 'string' && w.length === 10 ? w + 'T00:00:00+09:00' : w
  return new Date(s).toLocaleDateString('id-ID', { timeZone: 'Asia/Jayapura', day: '2-digit', month: 'short', year: 'numeric' })
}
export function waktu(w: string | Date | null | undefined) {
  if (!w) return '-'
  return new Date(w).toLocaleString('id-ID', { timeZone: 'Asia/Jayapura', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' WIT'
}
export const bulan = (w: string) =>
  new Date(w.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('id-ID', { month: 'short', year: '2-digit', timeZone: 'UTC' })

/** "1.234,5" -> 1234.5 */
export function keAngka(s: string): number {
  return Number(String(s).trim().replace(/\./g, '').replace(',', '.'))
}
