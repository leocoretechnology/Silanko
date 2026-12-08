import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Anchor, CalendarDays, LogOut, Menu as IkonMenu, RefreshCw, TriangleAlert, X, type LucideIcon } from 'lucide-react'
import { useAuth } from '../features/auth/AuthProvider'
import { useSyncOpsional } from '../lib/sync'
import { supabase, terkonfigurasi } from '../lib/supabase'
import { NAMA_ROLE } from '../lib/types'
import { tanggal, waktu } from '../lib/format'
import { tglWIT } from '../lib/tanggal'
import { MENU_SUPER } from './menuSuper'
import { DESKRIPSI } from './deskripsiHalaman'
import { Ombak } from './Ombak'
import { konfirmasi } from './Dialog'

export function BannerDummy() {
  const [ada, setAda] = useState(() => localStorage.getItem('silanko.dummy') === '1')
  useEffect(() => {
    if (!terkonfigurasi) return
    const cek = () => void supabase.rpc('ada_data_dummy').then(({ data, error }) => {
      if (error) return
      setAda(Boolean(data))
      localStorage.setItem('silanko.dummy', data ? '1' : '0')
    })
    cek()
    window.addEventListener('silanko:dummy', cek)
    return () => window.removeEventListener('silanko:dummy', cek)
  }, [])
  if (!ada) return null
  return (
    <div role="status" className="flex items-center justify-center gap-2 border-b border-amber-300 bg-amber-200 px-3 py-1 text-xs font-bold text-amber-950 print:hidden">
      <TriangleAlert className="size-4" aria-hidden /> DATA DUMMY, bukan data lapangan
    </div>
  )
}

export function Merek({ terang }: { terang?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className={`flex size-9 items-center justify-center rounded-xl ${terang ? 'bg-amber-300 text-navy' : 'bg-navy text-amber-300'}`}>
        <Anchor className="size-5" aria-hidden />
      </span>
      <span className={`text-lg font-extrabold tracking-tight ${terang ? 'text-white' : 'text-navy'}`}>SILANKO</span>
    </Link>
  )
}

function Titik({ warna }: { warna: string }) {
  return <span aria-hidden className={`inline-block size-2 shrink-0 rounded-full ${warna}`} />
}

function StatusSync() {
  const s = useSyncOpsional()
  if (!s) return null
  const pending = s.antrean.filter((a) => a.status === 'pending').length
  const ditolak = s.antrean.filter((a) => a.status === 'rejected' || a.status === 'conflict').length
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-1.5 text-xs">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
        <span className="flex items-center gap-1.5 font-semibold">
          <Titik warna={s.online ? 'bg-emerald-500' : 'bg-amber-500'} />
          {s.online ? `Online${pending ? `, ${pending} menunggu sinkron` : ''}` : `Offline, ${pending} transaksi menunggu sinkron`}
        </span>
        {ditolak > 0 && <span className="flex items-center gap-1.5 font-bold text-red-700"><Titik warna="bg-red-600" />{ditolak} transaksi ditolak server</span>}
        <span className="text-slate-500">Data master diperbarui {s.master ? waktu(s.master.waktu) : 'belum pernah'}</span>
        {s.galat && s.online && <span className="text-amber-700">Sinkron gagal: {s.galat}</span>}
      </div>
      <button className="btn-garis shrink-0 px-3 text-xs" disabled={!s.online || s.sibuk} onClick={() => void s.sinkronSekarang()}>
        <RefreshCw className={`size-4 ${s.sibuk ? 'animate-spin' : ''}`} aria-hidden />
        <span className="max-sm:sr-only">{s.sibuk ? 'Menyinkronkan…' : 'Sinkron sekarang'}</span>
      </button>
    </div>
  )
}

export interface Menu { ke: string; label: string; ikon: LucideIcon; grup?: string }

/** Menu yang merupakan awalan menu lain (halaman indeks) hanya aktif bila alamatnya persis */
const persis = (m: Menu, menu: Menu[]) => menu.some((x) => x.ke.startsWith(m.ke + '/'))

function Avatar({ nama }: { nama: string }) {
  const inisial = nama.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase()
  return <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-300 text-sm font-bold text-navy">{inisial}</span>
}

function useKeluar() {
  const { keluar } = useAuth()
  return async () => {
    if (await konfirmasi({ judul: 'Keluar dari akun?', pesan: 'Masuk kembali membutuhkan internet.', ya: 'Keluar', bahaya: true })) await keluar()
  }
}

/** Sidebar untuk dashboard (desktop tetap, HP berupa laci) */
function Sidebar({ menu, tutup }: { menu: Menu[]; tutup?: () => void }) {
  const { profil } = useAuth()
  const keluar = useKeluar()
  return (
    <div className="laut flex h-full flex-col text-slate-300">
      <div className="flex h-16 items-center justify-between px-4">
        <Merek terang />
        {tutup && <button className="flex size-11 items-center justify-center rounded-lg hover:bg-white/10" aria-label="Tutup menu" onClick={tutup}><X className="size-5" /></button>}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {menu.map((m, i) => (
          <Fragment key={m.ke}>
          {m.grup && m.grup !== menu[i - 1]?.grup && <div className="px-3 pt-3 pb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">{m.grup}</div>}
          <NavLink to={m.ke} end={persis(m, menu)} onClick={tutup}
            className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${isActive ? 'bg-linear-to-r from-white/20 to-white/5 font-semibold text-white shadow-[inset_3px_0_0_var(--color-amber-300)]' : 'hover:translate-x-0.5 hover:bg-white/8 hover:text-white'}`}>
            {({ isActive }) => (<><m.ikon className={`size-5 shrink-0 ${isActive ? 'text-amber-300' : ''}`} aria-hidden />{m.label}</>)}
          </NavLink>
          </Fragment>
        ))}
      </nav>
      <div className="m-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/8 p-2.5">
        <Avatar nama={profil?.nama ?? '?'} />
        <div className="min-w-0 flex-1 text-xs leading-tight">
          <div className="truncate font-semibold text-white">{profil?.nama}</div>
          <div className="truncate">{profil && NAMA_ROLE[profil.role]}</div>
        </div>
        <button className="flex size-11 items-center justify-center rounded-lg hover:bg-white/10 hover:text-white" aria-label="Keluar" title="Keluar" onClick={keluar}>
          <LogOut className="size-5" />
        </button>
      </div>
    </div>
  )
}

function TataDashboard({ menu, children }: { menu: Menu[]; children: ReactNode }) {
  const [buka, setBuka] = useState(false)
  const { profil } = useAuth()
  const { pathname } = useLocation()
  const aktif = [...menu].sort((a, b) => b.ke.length - a.ke.length).find((m) => pathname === m.ke || pathname.startsWith(m.ke + '/'))
  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 lg:block print:hidden"><Sidebar menu={menu} /></aside>
      {buka && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button className="absolute inset-0 bg-slate-900/50" aria-label="Tutup menu" onClick={() => setBuka(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] shadow-xl"><Sidebar menu={menu} tutup={() => setBuka(false)} /></aside>
        </div>
      )}
      <header className="sticky top-0 z-10 print:hidden">
        <BannerDummy />
        <div className="flex h-16 items-center gap-3 border-b border-slate-200/70 bg-white/75 px-4 backdrop-blur-xl lg:px-6">
          <button className="btn-garis size-11 px-0 lg:hidden" aria-label="Buka menu" onClick={() => setBuka(true)}><IkonMenu className="size-5" /></button>
          <p className="text-sm font-semibold text-slate-500">{aktif?.grup ?? (profil && NAMA_ROLE[profil.role])} <span className="mx-1 text-slate-300">/</span> <span className="text-navy">{aktif?.label ?? 'SILANKO'}</span></p>
          <span className="ml-auto flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 max-sm:hidden">
            <CalendarDays className="size-4 text-sky-600" aria-hidden />{tanggal(tglWIT())} · WIT
          </span>
        </div>
      </header>
      <main key={pathname} className="mx-auto max-w-7xl animate-muncul space-y-4 p-4 motion-reduce:animate-none lg:p-6">
        <div className="laut relative flex items-center gap-4 overflow-hidden rounded-3xl p-5 text-white shadow-angkat sm:p-7 print:hidden">
          <Ombak />
          {aktif && (
            <span className="relative flex size-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-amber-300 backdrop-blur max-sm:hidden">
              <aktif.ikon className="size-7" aria-hidden />
            </span>
          )}
          <div className="relative">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{aktif?.label ?? 'SILANKO'}</h1>
            <p className="mt-1 text-sm text-sky-100">{DESKRIPSI[aktif?.ke ?? '']}</p>
          </div>
        </div>
        {children}
      </main>
    </div>
  )
}

/** Tata letak HP: petugas, fasilitator (menu bawah) dan nelayan (tanpa menu) */
function TataHP({ menu, children }: { menu: Menu[]; children: ReactNode }) {
  const { profil } = useAuth()
  const keluar = useKeluar()
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 print:hidden">
        <div className="laut flex items-center justify-between gap-2 px-3 py-2">
          <Merek terang />
          <div className="flex items-center gap-2">
            <div className="text-right text-xs leading-tight text-slate-300">
              <div className="font-semibold text-white">{profil?.nama}</div>
              <div>{profil && NAMA_ROLE[profil.role]}</div>
            </div>
            <button className="flex size-11 items-center justify-center rounded-xl text-white hover:bg-white/10" aria-label="Keluar" title="Keluar" onClick={keluar}>
              <LogOut className="size-5" />
            </button>
          </div>
        </div>
        <StatusSync />
        <BannerDummy />
      </header>
      <main className={`mx-auto max-w-xl space-y-4 p-3 ${menu.length ? 'pb-24' : ''}`}>{children}</main>
      {menu.length > 0 && (
        <nav className="fixed inset-x-0 bottom-0 z-10 px-2 pb-2 print:hidden">
          <div className="mx-auto flex max-w-xl rounded-3xl border border-slate-200/80 bg-white/95 shadow-angkat backdrop-blur-xl">
            {menu.map((m, i) => (
              <NavLink key={m.ke} to={m.ke} end={i === 0}
                className={({ isActive }) => `flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${isActive ? 'text-navy' : 'text-slate-500'}`}>
                {({ isActive }) => (
                  <>
                    <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-all ${isActive ? 'bg-linear-to-br from-navy to-sky-800 text-amber-300 shadow-lg shadow-sky-900/30' : ''}`}><m.ikon className="size-5" aria-hidden /></span>
                    {m.label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}

export function Layout({ menu, bawah, children }: { menu: Menu[]; bawah?: boolean; children?: ReactNode }) {
  const { profil } = useAuth()
  const Tata = bawah || !menu.length ? TataHP : TataDashboard
  return <Tata menu={Tata === TataDashboard && profil?.role === 'super_admin' ? MENU_SUPER : menu}>{children ?? <Outlet />}</Tata>
}
