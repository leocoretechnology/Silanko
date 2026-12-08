import { tautanKartu } from '../auth/tokenKartu'

export interface DataKartu { token: string; nama: string; kode_nelayan: string; kampung?: string | null; is_dummy?: boolean }

/** Kartu nelayan seukuran KTP. Satu QR: dipindai petugas SPBU, atau kamera HP nelayan untuk masuk tanpa PIN. */
export async function cetakKartuNelayan(n: DataKartu) {
  const [{ jsPDF }, QR] = await Promise.all([import('jspdf'), import('qrcode')])
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [85.6, 54] })
  doc.setFillColor(15, 118, 110)
  doc.rect(0, 0, 85.6, 11, 'F')
  doc.setTextColor(255).setFont('helvetica', 'bold').setFontSize(11).text('KARTU NELAYAN · SILANKO', 4, 7.3)
  doc.setTextColor(0).setFontSize(10).text(doc.splitTextToSize(n.nama, 42), 4, 17)
  doc.setFontSize(14).text(n.kode_nelayan, 4, 28)
  doc.setFont('helvetica', 'normal').setFontSize(8)
  if (n.kampung) doc.text(doc.splitTextToSize(`Kampung ${n.kampung}`, 42), 4, 32.5)
  doc.text(['Di SPBU: tunjukkan ke petugas.', 'Buka akun: arahkan kamera HP', 'ke QR, lalu ketuk tautannya.'], 4, 39)
  doc.setFont('helvetica', 'bold').setTextColor(180, 0, 0).text('RAHASIA. Jangan difoto atau dipinjamkan.', 4, 51)
  doc.addImage(await QR.toDataURL(tautanKartu(window.location.origin, n.token, n.kode_nelayan), { margin: 1, width: 600 }), 'PNG', 48, 13, 34, 34)
  if (n.is_dummy) doc.setTextColor(255).setFontSize(7).text('DATA DUMMY', 81.6, 7, { align: 'right' })
  doc.save(`kartu_${n.kode_nelayan}.pdf`)
}
