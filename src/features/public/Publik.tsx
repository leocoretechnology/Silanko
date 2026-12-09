// Halaman tanpa login. Satu-satunya sumber data: v_statistik_publik (agregat).
import { Factory, Fish, Fuel, Package } from 'lucide-react'
import { Link, NavLink, Outlet, Route, Routes } from 'react-router-dom'
import { BannerDummy, Merek } from '../../components/Layout'
import { Ombak } from '../../components/Ombak'
import { Kartu, Keadaan, Pesan, useData } from '../../components/ui'
import { ok, supabase } from '../../lib/supabase'
import { angka, bulan } from '../../lib/format'
import { Grafik } from '../dashboard/Grafik'
import Kuesioner from './Kuesioner'

function Kerangka() {
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold ${isActive ? 'bg-white/15 text-white' : 'text-slate-300 hover:text-white'}`
  return (
    <div className="flex min-h-screen flex-col">
      <header>
        <div className="laut flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-white">
          <Merek terang />
          <nav className="flex flex-wrap gap-1">
            <NavLink to="/" end className={link}>Beranda</NavLink>
            <NavLink to="/statistik" className={link}>Statistik</NavLink>
            <NavLink to="/alur" className={link}>Alur</NavLink>
            <NavLink to="/kuesioner" className={link}>Kuesioner</NavLink>
            <Link to="/masuk" className="btn bg-amber-300 text-navy">Masuk</Link>
          </nav>
        </div>
        <BannerDummy />
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 p-3"><Outlet /></main>
      <footer className="border-t border-slate-200 p-5 text-center text-sm text-slate-500">Prototipe penelitian Kelompok 2, Mini Tesis MTI, SIMT ITS</footer>
    </div>
  )
}

function Beranda() {
  const pilar = [
    [Fuel, 'BBM bersubsidi', 'Pertalite (JBKP) disalurkan berdasarkan surat rekomendasi dinas, divalidasi sebelum diisi.'],
    [Fish, 'Hasil tangkapan', 'SPBU Nelayan membeli ikan dari nelayan dan mencatat berat, jenis, serta nilainya.'],
    [Factory, 'Olahan', 'Ikan diolah menjadi fillet, kepala ikan, dan ikan giling untuk dipasarkan ke Timika.'],
    [Package, 'Perbekalan', 'Sembako dan perbekalan melaut dicatat bersama transaksi lainnya.'],
  ] as const
  return (
    <>
      <section className="laut relative animate-muncul overflow-hidden rounded-3xl p-6 pb-14 text-white shadow-angkat motion-reduce:animate-none sm:p-12 sm:pb-20">
        <Ombak />
        <div className="relative">
        <h1 className="max-w-2xl text-3xl leading-[1.1] font-extrabold tracking-tight sm:text-5xl">Sistem Informasi Logistik Nelayan Kokonao</h1>
        <p className="mt-3 max-w-xl text-slate-200">Satu catatan terintegrasi per nelayan di SPBU Nelayan Kokonao, Distrik Mimika Barat, Kabupaten Mimika, Papua Tengah.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link to="/masuk" className="btn bg-amber-300 text-navy hover:bg-amber-200">Masuk</Link>
          <Link to="/statistik" className="btn border border-white/40 text-white hover:bg-white/10">Lihat statistik</Link>
        </div>
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        {pilar.map(([Ikon, j, t]) => (
          <div key={j} className="kartu flex gap-4 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-angkat">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-sky-500 to-blue-700 text-white shadow-lg"><Ikon className="size-6" aria-hidden /></span>
            <div><h2 className="font-bold text-navy">{j}</h2><p className="mt-1 text-sm text-slate-600">{t}</p></div>
          </div>
        ))}
      </div>
    </>
  )
}

function Statistik() {
  const d = useData<any[]>(async () => {
    try {
      const r = await ok<any[]>(supabase.from('v_statistik_publik').select('*'))
      localStorage.setItem('silanko.statistik', JSON.stringify(r))
      return r
    } catch (e) {
      const simpanan = localStorage.getItem('silanko.statistik')
      if (simpanan) return JSON.parse(simpanan)
      throw e
    }
  })
  if (!d.data) return <Keadaan {...d} />
  const k = (kategori: string) => d.data!.filter((r) => r.kategori === kategori)
  const angkaAtau = (v: unknown) => (v === null ? null : Number(v))
  const perKampung = k('nelayan_kampung').sort((a, b) => a.kampung.localeCompare(b.kampung))
    .map((r) => ({ kampung: r.kampung, nelayan: angkaAtau(r.jumlah_nelayan), kapal: angkaAtau(r.estimasi_kapal) }))
  const mesin = k('mesin').sort((a, b) => a.mesin_pk - b.mesin_pk).map((r) => ({ mesin: r.mesin_pk + ' PK', nelayan: angkaAtau(r.jumlah_nelayan) }))
  const perBulan = (kategori: string) => k(kategori).sort((a, b) => a.bulan.localeCompare(b.bulan)).slice(-12)
  const grafikBulan = (kategori: string) => perBulan(kategori).map((r) => ({ bulan: bulan(r.bulan), total: angkaAtau(r.total) }))
  const sembunyi = (kategori: string) => perBulan(kategori).filter((r) => r.disembunyikan).map((r) => bulan(r.bulan))
  const catatan = (kategori: string) => (sembunyi(kategori).length ? `Disembunyikan karena kurang dari 3 nelayan (<3): ${sembunyi(kategori).join(', ')}.` : undefined)
  return (
    <>
      <h1 className="text-2xl font-extrabold text-navy">Statistik</h1>
      <Grafik judul="Nelayan dan kapal per kampung" data={perKampung} x="kampung" ket="Jumlah kapal adalah estimasi (nelayan ÷ 4)."
        seri={[{ k: 'nelayan', nama: 'Nelayan' }, { k: 'kapal', nama: 'Kapal (estimasi)' }]} />
      <Grafik judul="Jenis mesin: 15 PK vs 40 PK" data={mesin} x="mesin" satuan="nelayan" seri={[{ k: 'nelayan', nama: 'Nelayan' }]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Grafik judul="BBM tersalurkan per bulan" data={grafikBulan('bbm_bulan')} x="bulan" satuan="L" seri={[{ k: 'total', nama: 'Liter' }]} ket={catatan('bbm_bulan')} />
        <Grafik judul="Ikan dibeli per bulan" data={grafikBulan('ikan_bulan')} x="bulan" satuan="kg" seri={[{ k: 'total', nama: 'Berat' }]} ket={catatan('ikan_bulan')} />
      </div>
      <Pesan>Total nelayan pada data agregat: {angka(mesin.reduce((a, m) => a + (m.nelayan ?? 0), 0))}. Angka hanya mencerminkan data yang tercatat.</Pesan>
    </>
  )
}

function Alur() {
  const langkah = [
    ['Rencana melaut', 'Nelayan menyampaikan rencana berangkat kepada petugas atau fasilitator.'],
    ['Validasi surat', 'Surat rekomendasi, status nelayan, kuota, dan stok diperiksa.'],
    ['Pengisian BBM', 'Petugas SPBU mencatat liter dan cara bayar.'],
    ['Melaut', 'Nelayan menangkap ikan.'],
    ['Setor ikan', 'Ikan ditimbang dan dibeli SPBU; bon dapat dipotong.'],
    ['Riwayat tercatat', 'BBM, ikan, dan perbekalan tersimpan dalam satu catatan per nelayan.'],
  ]
  return (
    <Kartu judul="Alur layanan">
      <ol className="mx-auto max-w-md">
        {langkah.map(([j, t], i) => (
          <li key={j}>
            <div className="flex gap-3 rounded-xl border-2 border-navy p-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy font-bold text-white">{i + 1}</span>
              <div><b className="text-navy">{j}</b><p className="text-sm">{t}</p></div>
            </div>
            {i < langkah.length - 1 && <div className="text-center text-2xl text-navy" aria-hidden>↓</div>}
          </li>
        ))}
      </ol>
    </Kartu>
  )
}

export default function Publik() {
  return (
    <Routes>
      <Route element={<Kerangka />}>
        <Route index element={<Beranda />} />
        <Route path="statistik" element={<Statistik />} />
        <Route path="alur" element={<Alur />} />
        <Route path="kuesioner" element={<Kuesioner />} />
      </Route>
    </Routes>
  )
}
