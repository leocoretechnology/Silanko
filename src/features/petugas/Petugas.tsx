import { Compass, Fish, Fuel, History, House, Package } from 'lucide-react'
import { Link, Route, Routes } from 'react-router-dom'
import { Layout } from '../../components/Layout'
import { Ombak } from '../../components/Ombak'
import { Lencana, Pesan, useAksi, useData } from '../../components/ui'
import { dbLokal, type ItemAntrean } from '../../lib/offline/db'
import { ok, supabase } from '../../lib/supabase'
import { useSync } from '../../lib/sync'
import { kg, liter, rp, tanggal, waktu } from '../../lib/format'
import { awalHariISO, tglWIT } from '../../lib/tanggal'
import { useProfil } from '../auth/AuthProvider'
import { FormBBM } from '../bbm/FormBBM'
import { FormIkan } from '../ikan/FormIkan'
import { FormPerbekalan } from '../perbekalan/FormPerbekalan'
import { FormRencana } from '../rencana/FormRencana'
import { konfirmasi, tanya } from '../../components/Dialog'

const TABEL = ['transaksi_bbm', 'pembelian_ikan', 'transaksi_perbekalan'] as const

/** Gabungan transaksi hari ini: antrean lokal + baris milik petugas di server */
function useHariIni() {
  const profil = useProfil()
  const { antrean, online } = useSync()
  const kunciAntrean = antrean.map((a) => a.client_uuid + a.status).join()
  const server = useData(async () => {
    const hasil = await Promise.all(TABEL.map((t) =>
      ok<any[]>(supabase.from(t).select('*, nelayan(nama)').eq('created_by', profil.id).is('deleted_at', null).gte('waktu_transaksi', awalHariISO()))))
    return TABEL.flatMap((t, i) => hasil[i].map((r) => ({ ...r, tipe: t })))
  }, [kunciAntrean, online])

  const hari = tglWIT()
  const lokal = antrean.filter((a) => tglWIT(a.waktu) === hari)
  const diServer = server.data ?? []
  const idServer = new Set(diServer.map((r) => r.client_uuid))

  const baris = [
    ...lokal.filter((a) => !idServer.has(a.client_uuid)).map((a: ItemAntrean) => ({
      id: a.client_uuid, tipe: a.tipe, waktu: a.waktu, status: a.status, ringkas: a.ringkas, alasan: a.alasan, data: a.data, lokal: true,
    })),
    ...diServer.map((r) => ({
      id: r.client_uuid, tipe: r.tipe, waktu: r.waktu_transaksi, status: 'synced', alasan: null, data: r, lokal: false,
      ringkas: `${r.tipe === 'transaksi_bbm' ? 'BBM ' + liter(r.liter) : r.tipe === 'pembelian_ikan' ? 'Ikan ' + kg(r.total_kg) : 'Perbekalan'} · ${r.nelayan?.nama ?? ''} · ${rp(r.total_rp)}`,
    })),
  ].sort((a, b) => b.waktu.localeCompare(a.waktu))
  // Daftar "server" tidak tersedia saat offline: tetap tampilkan yang lokal
  return { baris, muatUlang: server.muatUlang }
}

function Beranda() {
  const profil = useProfil()
  const { baris } = useHariIni()
  const { antrean } = useSync()
  const sah = baris.filter((b) => b.status === 'pending' || b.status === 'synced')
  const bbm = sah.filter((b) => b.tipe === 'transaksi_bbm').reduce((a, b) => a + Number(b.data.liter), 0)
  const ikan = sah.filter((b) => b.tipe === 'pembelian_ikan').reduce((a, b) =>
    a + Number(b.data.total_kg ?? b.data.detail?.reduce((x: number, d: any) => x + d.berat_kg, 0) ?? 0), 0)
  const menunggu = antrean.filter((a) => a.status === 'pending').length
  return (
    <div className="animate-muncul space-y-3 motion-reduce:animate-none">
      <section className="laut relative overflow-hidden rounded-3xl p-5 text-white shadow-angkat">
        <Ombak />
        <div className="relative">
          <p className="text-sm text-sky-200">{tanggal(tglWIT())} · WIT</p>
          <h1 className="text-2xl font-extrabold tracking-tight">Halo, {profil.nama}</h1>
          <dl className="mt-4 grid grid-cols-3 gap-2">
            {[['BBM tersalur', liter(bbm)], ['Ikan dibeli', kg(ikan)], ['Menunggu sinkron', menunggu]].map(([label, nilai]) => (
              <div key={label} className="flex flex-col justify-between rounded-2xl border border-white/15 bg-white/10 p-3">
                <dt className="text-[11px] leading-tight font-semibold text-sky-100">{label}</dt>
                <dd className="mt-1 text-lg font-extrabold tabular-nums">{nilai}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-sky-200">Hanya transaksi yang Anda input.</p>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3">
        {([['/petugas/bbm', 'Isi BBM', 'Validasi surat dan kuota', Fuel, 'from-sky-500 to-blue-700'],
          ['/petugas/ikan', 'Setor Ikan', 'Timbang dan bayar tangkapan', Fish, 'from-teal-500 to-emerald-700'],
          ['/petugas/perbekalan', 'Perbekalan', 'Sembako dan keperluan melaut', Package, 'from-amber-500 to-orange-700'],
          ['/petugas/rencana', 'Rencana Melaut', 'Jadwal dan estimasi BBM', Compass, 'from-indigo-500 to-violet-700']] as const).map(([ke, judul, ket, Ikon, warna]) => (
          <Link key={ke} to={ke} className="kartu flex min-h-36 flex-col justify-between gap-3 transition-all active:scale-[0.97] active:bg-slate-50">
            <span className={`flex size-12 items-center justify-center rounded-2xl bg-linear-to-br text-white shadow-lg ${warna}`}><Ikon className="size-6" aria-hidden /></span>
            <span><span className="block text-lg leading-tight font-bold text-navy">{judul}</span><span className="mt-0.5 block text-xs text-slate-500">{ket}</span></span>
          </Link>
        ))}
      </div>
    </div>
  )
}

function Riwayat() {
  const { baris, muatUlang } = useHariIni()
  const { sinkronSekarang } = useSync()
  const aksi = useAksi()

  const hapus = async (b: (typeof baris)[number]) => {
    if (b.lokal && b.status !== 'synced') {
      if (await konfirmasi({ judul: 'Buang catatan ini?', pesan: 'Catatan belum terkirim ke server dan akan hilang dari HP.', ya: 'Buang', bahaya: true })) await dbLokal.antrean.delete(b.id)
      return
    }
    const alasan = await tanya({ judul: 'Batalkan transaksi?', label: 'Alasan membatalkan', ya: 'Batalkan transaksi', bahaya: true })
    if (alasan === null) return
    void aksi.jalankan(async () => {
      await ok(supabase.rpc('hapus_transaksi', { p_tabel: b.tipe, p_id: b.id, p_alasan: alasan }))
      await dbLokal.antrean.delete(b.id)
      muatUlang()
      await sinkronSekarang()
    }, 'Transaksi dibatalkan.')
  }

  return (
    <div className="space-y-2">
      <h1 className="text-xl font-extrabold text-navy">Riwayat hari ini</h1>
      <p className="text-sm text-slate-600">Salah input? Batalkan lalu catat ulang.</p>
      {baris.map((b) => (
        <div key={b.id} className="kartu space-y-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-bold">{b.ringkas}</div>
              <div className="text-xs text-slate-600">{waktu(b.waktu)}</div>
            </div>
            <Lencana status={b.status} />
          </div>
          {b.alasan && <Pesan jenis={b.status === 'conflict' ? 'awas' : 'galat'}>{b.alasan}</Pesan>}
          {b.tipe !== 'nelayan' && b.tipe !== 'kapal' && b.tipe !== 'rencana_melaut' && (
            <button className="btn-garis text-red-700" onClick={() => void hapus(b)}>{b.lokal && b.status !== 'synced' ? 'Buang' : 'Batalkan'}</button>
          )}
        </div>
      ))}
      {!baris.length && <p className="kartu">Belum ada transaksi hari ini.</p>}
    </div>
  )
}

export default function Petugas() {
  return (
    <Routes>
      <Route element={<Layout bawah menu={[
        { ke: '/petugas', label: 'Beranda', ikon: House }, { ke: '/petugas/bbm', label: 'BBM', ikon: Fuel },
        { ke: '/petugas/ikan', label: 'Ikan', ikon: Fish }, { ke: '/petugas/perbekalan', label: 'Perbekalan', ikon: Package },
        { ke: '/petugas/riwayat', label: 'Riwayat', ikon: History },
      ]} />}>
        <Route index element={<Beranda />} />
        <Route path="bbm" element={<FormBBM />} />
        <Route path="ikan" element={<FormIkan />} />
        <Route path="perbekalan" element={<FormPerbekalan />} />
        <Route path="rencana" element={<FormRencana />} />
        <Route path="riwayat" element={<Riwayat />} />
      </Route>
    </Routes>
  )
}
