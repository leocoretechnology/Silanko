import { tautanKartu } from '../auth/tokenKartu'

export interface DataKartu { token: string; nama: string; kode_nelayan: string; kampung?: string | null; is_dummy?: boolean }

/** Kartu cetak seukuran KTP untuk masuk tanpa username dan PIN */
export async function cetakKartuMasuk(n: DataKartu) {
  const [{ jsPDF }, QR] = await Promise.all([import('jspdf'), import('qrcode')])
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [85.6, 54] })
  doc.setFillColor(15, 118, 110)
  doc.rect(0, 0, 85.6, 11, 'F')
  doc.setTextColor(255).setFont('helvetica', 'bold').setFontSize(12).text('KARTU MASUK · SILANKO', 4, 7.5)
  doc.setTextColor(0).setFontSize(10).text(doc.splitTextToSize(n.nama, 42), 4, 18)
  doc.setFontSize(13).text(n.kode_nelayan, 4, 29)
  doc.setFont('helvetica', 'normal').setFontSize(8)
    .text(['1. Buka kamera HP', '2. Arahkan ke kotak QR', '3. Ketuk tautan yang muncul'], 4, 36)
  doc.setFont('helvetica', 'bold').setTextColor(180, 0, 0).text('RAHASIA. Jangan difoto atau dipinjamkan.', 4, 50)
  doc.addImage(await QR.toDataURL(tautanKartu(window.location.origin, n.token), { margin: 1, width: 600 }), 'PNG', 48, 13, 34, 34)
  if (n.is_dummy) doc.setTextColor(255).setFontSize(7).text('DATA DUMMY', 66, 7)
  doc.save(`kartu_masuk_${n.kode_nelayan}.pdf`)
}
