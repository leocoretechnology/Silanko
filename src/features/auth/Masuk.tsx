import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { PindaiQR } from '../../components/PindaiQR'
import { tokenDariKartu } from './tokenKartu'
import { Fish, Fuel, Package, QrCode, WifiOff } from 'lucide-react'
import { Ombak } from '../../components/Ombak'
import { Bidang, Pesan } from '../../components/ui'
import { terkonfigurasi } from '../../lib/supabase'
import { Merek } from '../../components/Layout'
import { BERANDA } from '../../lib/types'
import { useAuth } from './AuthProvider'

export default function Masuk() {
  const { profil, memuat, pesan, masukEmail, masukPin } = useAuth()
  const [cara, setCara] = useState<'pin' | 'email'>('pin')
  const [id, setId] = useState('')
  const [rahasia, setRahasia] = useState('')
  const [galat, setGalat] = useState('')
  const [pindai, setPindai] = useState(false)
  const nav = useNavigate()

  if (profil) return <Navigate to={BERANDA[profil.role]} replace />

  const kirim = async (e: FormEvent) => {
    e.preventDefault()
    setGalat('')
    try {
      if (cara === 'pin') {
        if (!/^\d{6}$/.test(rahasia)) throw new Error('PIN harus 6 digit.')
        await masukPin(id.trim().toLowerCase(), rahasia)
      } else await masukEmail(id.trim(), rahasia)
    } catch (err) {
      setGalat((err as Error).message)
    }
  }
  const ganti = (c: 'pin' | 'email') => { setCara(c); setId(''); setRahasia(''); setGalat('') }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="laut relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <Ombak />
        <Merek terang />
        <div className="relative">
          <h2 className="max-w-xl text-4xl xl:text-5xl leading-[1.1] font-extrabold tracking-tight">Satu catatan untuk <span className="bg-linear-to-r from-amber-200 to-amber-400 bg-clip-text text-transparent">BBM, ikan, dan perbekalan</span> nelayan.</h2>
          <p className="mt-3 max-w-md text-slate-300">SPBU Nelayan Kokonao, Distrik Mimika Barat, Kabupaten Mimika.</p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {([[Fuel, 'BBM bersubsidi'], [Fish, 'Hasil tangkapan'], [Package, 'Perbekalan'], [WifiOff, 'Bisa offline']] as const).map(([Ikon, t]) => (
              <li key={t} className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-sm font-medium"><Ikon className="size-4 text-amber-300" aria-hidden />{t}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-slate-300">Prototipe penelitian Kelompok 2, Mini Tesis MTI, SIMT ITS</p>
      </section>
      <div className="flex items-center justify-center p-4">
      <form onSubmit={kirim} className="w-full max-w-md animate-muncul space-y-4 motion-reduce:animate-none sm:rounded-3xl sm:border sm:border-slate-200/70 sm:bg-white sm:p-8 sm:shadow-angkat">
        <div className="lg:hidden"><Merek /></div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy">Masuk ke akun Anda</h1>
        {pindai ? (
          <PindaiQR tutup={() => setPindai(false)} hasil={(t) => {
            const token = tokenDariKartu(t)
            setPindai(false)
            if (token) nav('/kartu#' + token)
            else setGalat('Kartu ini tidak bisa dipakai untuk masuk. Minta fasilitator mencetak kartu nelayan baru.')
          }} />
        ) : (
          <button type="button" className="btn min-h-14 w-full bg-linear-to-r from-teal-600 to-emerald-700 text-base text-white shadow-lg" onClick={() => { setGalat(''); setPindai(true) }}>
            <QrCode className="size-6" aria-hidden />Nelayan: pindai kartu Anda
          </button>
        )}
        <p className="text-center text-xs font-semibold tracking-wide text-slate-400 uppercase">atau masuk dengan</p>
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-200/70 p-1">
          {([['pin', 'Username + PIN'], ['email', 'Email']] as const).map(([v, t]) => (
            <button key={v} type="button" aria-pressed={cara === v} className={`btn ${cara === v ? 'bg-white text-navy shadow-kartu' : 'text-slate-600'}`} onClick={() => ganti(v)}>{t}</button>
          ))}
        </div>
        <p className="text-sm text-slate-600">{cara === 'pin' ? 'Petugas SPBU, fasilitator, dan nelayan (kode nelayan, mis. nly-0001).' : 'Super admin, admin dinas, dan pengelola SPBU.'}</p>
        {!terkonfigurasi && <Pesan jenis="galat">Supabase belum dikonfigurasi. Isi berkas .env sesuai README.</Pesan>}
        <Pesan jenis="awas">{pesan}</Pesan>
        <Bidang label={cara === 'pin' ? 'Username / kode nelayan' : 'Email'}>
          <input className="input" type={cara === 'email' ? 'email' : 'text'} autoCapitalize="none" autoComplete="username" required value={id} onChange={(e) => setId(e.target.value)} />
        </Bidang>
        <Bidang label={cara === 'pin' ? 'PIN 6 digit' : 'Password'}>
          <input className="input" type="password" inputMode={cara === 'pin' ? 'numeric' : undefined} maxLength={cara === 'pin' ? 6 : 72} autoComplete="current-password" required value={rahasia} onChange={(e) => setRahasia(e.target.value)} />
        </Bidang>
        <Pesan jenis="galat">{galat}</Pesan>
        <button className="btn-utama w-full" disabled={memuat}>{memuat ? 'Memeriksa…' : 'Masuk'}</button>
        <Link to="/" className="block py-2 text-center text-sm font-semibold text-navy underline">Kembali ke beranda</Link>
      </form>
      </div>
    </div>
  )
}
