// Kartu nelayan PDF ukuran kartu ID (85,6 x 54 mm) dengan QR kode nelayan. Bisa dibuat offline.
export async function cetakKartu(n: { nama: string; kode_nelayan: string; kampung: string; is_dummy?: boolean }) {
  const [{ jsPDF }, QR] = await Promise.all([import('jspdf'), import('qrcode')])
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [85.6, 54] })
  doc.setFillColor(23, 39, 65)
  doc.rect(0, 0, 85.6, 13, 'F')
  doc.setTextColor(255).setFont('helvetica', 'bold').setFontSize(12).text('KARTU NELAYAN · SILANKO', 4, 8.5)
  doc.setTextColor(0).setFontSize(11).text(doc.splitTextToSize(n.nama, 48), 4, 22)
  doc.setFontSize(16).text(n.kode_nelayan, 4, 38)
  doc.setFont('helvetica', 'normal').setFontSize(9).text('Kampung ' + n.kampung, 4, 45)
  doc.addImage(await QR.toDataURL(n.kode_nelayan, { margin: 1, width: 300 }), 'PNG', 53, 17, 29, 29)
  if (n.is_dummy) doc.setFontSize(8).setTextColor(180, 0, 0).text('DATA DUMMY', 4, 51)
  doc.save(`kartu_${n.kode_nelayan}.pdf`)
}
