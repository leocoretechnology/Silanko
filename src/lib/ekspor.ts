// Ekspor CSV / Excel dan baca Excel. ExcelJS dimuat hanya saat dipakai.
type Baris = Record<string, unknown>

function unduh(nama: string, isi: BlobPart, tipe: string) {
  const url = URL.createObjectURL(new Blob([isi], { type: tipe }))
  const a = document.createElement('a')
  a.href = url
  a.download = nama
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Cegah teks ditafsirkan sebagai rumus oleh spreadsheet */
const aman = (v: unknown) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v)

export function eksporCSV(nama: string, baris: Baris[]) {
  if (!baris.length) throw new Error('Tidak ada data pada periode ini.')
  const kolom = Object.keys(baris[0])
  // Pemisah titik koma: lazim untuk Excel berbahasa Indonesia
  const sel = (v: unknown) => {
    const s = typeof v === 'number' ? String(v).replace('.', ',') : String(aman(v) ?? '')
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const teks = [kolom.join(';'), ...baris.map((b) => kolom.map((k) => sel(b[k])).join(';'))].join('\r\n')
  unduh(nama + '.csv', '﻿' + teks, 'text/csv;charset=utf-8')
}

export async function eksporExcel(nama: string, lembar: { nama: string; baris: Baris[]; kolom?: string[] }[]) {
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  for (const l of lembar) {
    const ws = wb.addWorksheet(l.nama)
    const kolom = l.kolom ?? Object.keys(l.baris[0] ?? { Keterangan: '' })
    ws.columns = kolom.map((k) => ({ header: k, key: k, width: Math.max(14, k.length + 2) }))
    ws.getRow(1).font = { bold: true }
    for (const b of l.baris) ws.addRow(Object.fromEntries(Object.entries(b).map(([k, v]) => [k, aman(v)])))
    // Kolom NIK sebagai teks agar 16 digit tidak berubah
    const nik = kolom.indexOf('NIK')
    if (nik >= 0) ws.getColumn(nik + 1).numFmt = '@'
  }
  unduh(nama + '.xlsx', await wb.xlsx.writeBuffer(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}

/** Baca lembar pertama; baris judul dicari dari sel "NIK" */
export async function bacaExcel(file: File, kolomWajib: string[]): Promise<Record<string, string>[]> {
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await file.arrayBuffer())
  const ws = wb.worksheets[0]
  if (!ws) throw new Error('Berkas tidak berisi lembar kerja.')
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
  let judul = 0
  const posisi: Record<string, number> = {}
  ws.eachRow((row, n) => {
    if (judul) return
    row.eachCell((c, i) => {
      const k = kolomWajib.find((x) => norm(x) === norm(c.text))
      if (k) posisi[k] = i
    })
    if (posisi.NIK) judul = n
  })
  const hilang = kolomWajib.filter((k) => !posisi[k])
  if (hilang.length) throw new Error('Kolom tidak ditemukan: ' + hilang.join(', '))
  const hasil: Record<string, string>[] = []
  for (let n = judul + 1; n <= ws.rowCount; n++) {
    const row = ws.getRow(n)
    const r = Object.fromEntries(kolomWajib.map((k) => [k, row.getCell(posisi[k]).text.trim()]))
    if (r.Nama || r.NIK || r['Nomor Surat']) hasil.push(r)
  }
  return hasil
}
