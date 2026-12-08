// Kartu nelayan di HP. Isi QR sama dengan kartu cetak (kode nelayan) dan dibuat di perangkat, jadi bisa offline.
import { Maximize2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Modal } from '../../components/Dialog'

export interface IdentitasNelayan {
  kode_nelayan: string
  nama: string
  is_dummy?: boolean
  kampung?: { nama: string } | null
}

export function KartuQR({ n }: { n: IdentitasNelayan }) {
  const [gambar, setGambar] = useState('')
  const [besar, setBesar] = useState(false)
  useEffect(() => {
    void import('qrcode').then((QR) => QR.toDataURL(n.kode_nelayan, { margin: 2, width: 600 })).then(setGambar)
  }, [n.kode_nelayan])
  if (!gambar) return null
  const alt = `QR kartu nelayan ${n.kode_nelayan}`
  return (
    <>
      <button type="button" className="kartu flex w-full items-center gap-4 text-left transition-all active:scale-[0.98]" onClick={() => setBesar(true)}>
        <img src={gambar} alt={alt} className="size-24 shrink-0 rounded-xl border border-slate-200" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-bold tracking-wide text-sky-700 uppercase">Kartu nelayan</span>
          <span className="block text-lg leading-tight font-extrabold text-navy">{n.nama}</span>
          <span className="block text-sm text-slate-600">{n.kode_nelayan}{n.kampung && ` · ${n.kampung.nama}`}</span>
          <span className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-sky-700"><Maximize2 className="size-4" aria-hidden />Perbesar QR</span>
        </span>
      </button>
      {besar && (
        <Modal judul="Kartu nelayan" tutup={() => setBesar(false)} lebar="max-w-sm">
          <div className="text-center">
            <p className="text-sm text-slate-600">Tunjukkan ke petugas SPBU.</p>
            <img src={gambar} alt={alt} className="mx-auto my-2 w-full max-w-72" />
            <p className="text-3xl font-extrabold tracking-wide text-navy">{n.kode_nelayan}</p>
            <p className="font-semibold">{n.nama}</p>
            {n.kampung && <p className="text-sm text-slate-600">Kampung {n.kampung.nama}</p>}
            {n.is_dummy && <p className="mt-2 text-xs font-bold text-red-700">DATA DUMMY</p>}
          </div>
        </Modal>
      )}
    </>
  )
}
