// Pemindai QR memakai kamera belakang
import { useEffect, useState } from 'react'
import { Pesan } from './ui'

export function PindaiQR({ hasil, tutup }: { hasil: (teks: string) => void; tutup: () => void }) {
  const [galat, setGalat] = useState('')
  useEffect(() => {
    let batal = false
    let hentikan = () => {}
    void import('html5-qrcode').then(async ({ Html5Qrcode }) => {
      if (batal) return
      const q = new Html5Qrcode('pemindai')
      try {
        await q.start({ facingMode: 'environment' }, { fps: 8, qrbox: 220 }, (t) => hasil(t), undefined)
        hentikan = () => void q.stop().catch(() => {})
        if (batal) hentikan()
      } catch {
        setGalat('Kamera tidak bisa dibuka. Beri izin kamera atau ketik secara manual.')
      }
    })
    return () => { batal = true; hentikan() }
  }, [])
  return (
    <div className="space-y-2">
      <div id="pemindai" className="overflow-hidden rounded-lg" />
      <Pesan jenis="galat">{galat}</Pesan>
      <button type="button" className="btn-garis w-full" onClick={tutup}>Tutup kamera</button>
    </div>
  )
}
