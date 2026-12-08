// Halaman tujuan QR kartu nelayan: /kartu?n=<kode nelayan>#<kode rahasia>
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Merek } from '../../components/Layout'
import { Pesan } from '../../components/ui'
import { useAuth } from './AuthProvider'
import { tokenDariKartu } from './tokenKartu'

export default function MasukKartu() {
  const { profil, masukKartu } = useAuth()
  const [token] = useState(() => tokenDariKartu(window.location.href))
  const [galat, setGalat] = useState(token ? '' : 'Kartu tidak terbaca. Pindai ulang kartu nelayan Anda.')
  const [selesai, setSelesai] = useState(false)
  const sudah = useRef(false)
  // Akun petugas/admin di perangkat ini tidak boleh diganti diam-diam
  const dipakaiLain = useRef(profil && profil.role !== 'nelayan')

  useEffect(() => {
    window.history.replaceState(null, '', '/kartu') // jangan tinggalkan kode di riwayat peramban
    if (!token || sudah.current || dipakaiLain.current) return
    sudah.current = true
    masukKartu(token).then(() => setSelesai(true)).catch((e: Error) => setGalat(e.message))
  }, [])

  if (selesai) return <Navigate to="/saya" replace />
  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
      <Merek />
      {dipakaiLain.current ? (
        <Pesan jenis="awas">HP ini sedang dipakai akun {profil?.nama}. Keluar dulu, lalu pindai kartu lagi.</Pesan>
      ) : galat ? (
        <Pesan jenis="galat">{galat}</Pesan>
      ) : (
        <p role="status" className="flex items-center gap-3 text-lg font-semibold text-navy">
          <span aria-hidden className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-sky-600" />Sedang masuk…
        </p>
      )}
      <Link to="/masuk" className="btn-garis w-full">Ke halaman masuk</Link>
    </div>
  )
}
