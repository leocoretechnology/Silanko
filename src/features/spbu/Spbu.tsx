import { ArrowLeftRight, BookText, Boxes, Factory, FileDown, Fish, Fuel, Package, LayoutDashboard, ShieldAlert, SlidersHorizontal, UserCog } from 'lucide-react'
import { useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Layout } from '../../components/Layout'
import { Crud } from '../../components/Crud'
import { Tabel } from '../../components/Tabel'
import { Bidang, Kartu, Keadaan, Lencana, useAksi, useData } from '../../components/ui'
import { ok, semua, supabase } from '../../lib/supabase'
import { angka, kg, liter, rp, tanggal, waktu } from '../../lib/format'
import { awalHariISO, tambahHari, tglWIT } from '../../lib/tanggal'
import { eksporCSV, eksporExcel } from '../../lib/ekspor'
import { Pengguna } from '../admin/Pengguna'
import { DashboardSpbu } from './Dashboard'
import { GerbangSpbu, useSpbu } from './useSpbu'
import { Modal, tanya } from '../../components/Dialog'

const BBM = [{ v: 'pertalite', t: 'Pertalite' }, { v: 'solar', t: 'Solar' }]
const GRADE = ['A', 'B', 'C'].map((g) => ({ v: g, t: g }))

function Stok() {
  const spbu = useSpbu()
  const [versi, setVersi] = useState(0)
  const produk = useData<any[]>(() => ok(supabase.from('produk_olahan').select('*').eq('spbu_id', spbu!)), [spbu, versi])
  if (!spbu || !produk.data) return <Keadaan {...produk} />
  const opsi = produk.data.map((p) => ({ v: p.id, t: `${p.nama} (stok ${angka(p.stok_kg)} kg)` }))
  const nama = (id: string) => produk.data!.find((p) => p.id === id)?.nama ?? '-'
  const muat = (t: string) => () => supabase.from(t).select('*').eq('spbu_id', spbu).is('deleted_at', null).order('tanggal', { ascending: false }).limit(500)
  const segar = () => setVersi((v) => v + 1)
  const hariIni = tglWIT()
  return (
    <>
      <Crud judul="Penerimaan BBM (stok masuk)" tabel="penerimaan_bbm" muat={muat('penerimaan_bbm')} tambahan={{ spbu_id: spbu }} bisaUbah={false} bisaHapus
        kolom={[
          { k: 'tanggal', judul: 'Tanggal', sel: (r) => tanggal(r.tanggal) }, { k: 'jenis_bbm', judul: 'BBM' },
          { k: 'liter', judul: 'Liter', kanan: true, sel: (r) => liter(r.liter) }, { k: 'no_do', judul: 'No. DO' }, { k: 'catatan', judul: 'Catatan' },
        ]}
        isian={[
          { k: 'tanggal', label: 'Tanggal', jenis: 'tanggal', bawaan: hariIni }, { k: 'jenis_bbm', label: 'Jenis BBM', jenis: 'pilihan', opsi: BBM },
          { k: 'liter', label: 'Liter', jenis: 'angka' }, { k: 'no_do', label: 'Nomor DO', wajib: false }, { k: 'catatan', label: 'Catatan', wajib: false },
        ]} />
      <Crud judul="Produksi olahan" tabel="produksi_olahan" muat={muat('produksi_olahan')} tambahan={{ spbu_id: spbu }} bisaUbah={false} bisaHapus setelahSimpan={segar}
        kolom={[
          { k: 'tanggal', judul: 'Tanggal', sel: (r) => tanggal(r.tanggal) }, { k: 'produk_olahan_id', judul: 'Produk', sel: (r) => nama(r.produk_olahan_id) },
          { k: 'bahan_kg', judul: 'Bahan', kanan: true, sel: (r) => kg(r.bahan_kg) }, { k: 'hasil_kg', judul: 'Hasil', kanan: true, sel: (r) => kg(r.hasil_kg) },
          { k: 'rendemen_persen', judul: 'Rendemen', kanan: true, sel: (r) => angka(r.rendemen_persen) + '%' },
        ]}
        isian={[
          { k: 'tanggal', label: 'Tanggal', jenis: 'tanggal', bawaan: hariIni }, { k: 'produk_olahan_id', label: 'Produk', jenis: 'pilihan', opsi },
          { k: 'bahan_kg', label: 'Bahan ikan (kg)', jenis: 'angka' }, { k: 'hasil_kg', label: 'Hasil (kg)', jenis: 'angka' }, { k: 'catatan', label: 'Catatan', wajib: false },
        ]} />
      <Crud judul="Penjualan olahan" tabel="penjualan_olahan" muat={muat('penjualan_olahan')} tambahan={{ spbu_id: spbu }} bisaUbah={false} bisaHapus setelahSimpan={segar}
        kolom={[
          { k: 'tanggal', judul: 'Tanggal', sel: (r) => tanggal(r.tanggal) }, { k: 'pembeli_nama', judul: 'Pembeli' }, { k: 'tujuan_kota', judul: 'Tujuan' },
          { k: 'produk_olahan_id', judul: 'Produk', sel: (r) => nama(r.produk_olahan_id) }, { k: 'qty_kg', judul: 'Qty', kanan: true, sel: (r) => kg(r.qty_kg) },
          { k: 'total_rp', judul: 'Total', kanan: true, sel: (r) => rp(r.total_rp) }, { k: 'biaya_kirim_rp', judul: 'Biaya kirim', kanan: true, sel: (r) => rp(r.biaya_kirim_rp) },
        ]}
        isian={[
          { k: 'tanggal', label: 'Tanggal', jenis: 'tanggal', bawaan: hariIni }, { k: 'pembeli_nama', label: 'Nama pembeli' },
          { k: 'tujuan_kota', label: 'Kota tujuan', bawaan: 'Timika' }, { k: 'produk_olahan_id', label: 'Produk', jenis: 'pilihan', opsi },
          { k: 'qty_kg', label: 'Jumlah (kg)', jenis: 'angka' }, { k: 'harga_per_kg', label: 'Harga/kg', jenis: 'angka' },
          { k: 'biaya_kirim_rp', label: 'Biaya kirim', jenis: 'angka', bawaan: '0' },
        ]} />
    </>
  )
}

function Master() {
  const spbu = useSpbu()
  if (!spbu) return null
  const muat = (t: string, urut: string, naik = true) => () => supabase.from(t).select('*').eq('spbu_id', spbu).order(urut, { ascending: naik })
  const tambahan = { spbu_id: spbu }
  const mulai = { k: 'berlaku_mulai', judul: 'Berlaku mulai', sel: (r: any) => waktu(r.berlaku_mulai) }
  return (
    <>
      <p className="text-sm text-slate-600">Harga tidak diubah di tempat: tambahkan baris baru, dan baris terbaru menjadi harga aktif.</p>
      <Crud judul="Harga BBM" tabel="harga_bbm" muat={muat('harga_bbm', 'berlaku_mulai', false)} tambahan={tambahan} bisaUbah={false}
        kolom={[{ k: 'jenis_bbm', judul: 'BBM' }, { k: 'harga_per_liter', judul: 'Harga/L', kanan: true, sel: (r) => rp(r.harga_per_liter) }, mulai]}
        isian={[{ k: 'jenis_bbm', label: 'Jenis BBM', jenis: 'pilihan', opsi: BBM }, { k: 'harga_per_liter', label: 'Harga per liter', jenis: 'angka' }]} />
      <Crud judul="Harga ikan" tabel="harga_ikan" muat={muat('harga_ikan', 'berlaku_mulai', false)} tambahan={tambahan} bisaUbah={false}
        kolom={[{ k: 'jenis_ikan', judul: 'Jenis' }, { k: 'grade', judul: 'Grade' }, { k: 'harga_per_kg', judul: 'Harga/kg', kanan: true, sel: (r) => rp(r.harga_per_kg) }, mulai]}
        isian={[{ k: 'jenis_ikan', label: 'Jenis ikan' }, { k: 'grade', label: 'Grade', jenis: 'pilihan', opsi: GRADE }, { k: 'harga_per_kg', label: 'Harga per kg', jenis: 'angka' }]} />
      <Crud judul="Barang perbekalan" tabel="barang_perbekalan" muat={muat('barang_perbekalan', 'nama')} tambahan={tambahan}
        kolom={[
          { k: 'nama', judul: 'Nama' }, { k: 'satuan', judul: 'Satuan' }, { k: 'harga_jual', judul: 'Harga jual', kanan: true, sel: (r) => rp(r.harga_jual) },
          { k: 'stok', judul: 'Stok', kanan: true, sel: (r) => angka(r.stok) }, { k: 'aktif', judul: 'Aktif', sel: (r) => (r.aktif ? 'Ya' : 'Tidak') },
        ]}
        isian={[
          { k: 'nama', label: 'Nama barang' }, { k: 'satuan', label: 'Satuan' }, { k: 'harga_jual', label: 'Harga jual', jenis: 'angka' },
          { k: 'stok', label: 'Stok', jenis: 'angka', bawaan: '0' }, { k: 'aktif', label: 'Aktif', jenis: 'centang' },
        ]} />
      <Crud judul="Produk olahan" tabel="produk_olahan" muat={muat('produk_olahan', 'nama')} tambahan={tambahan}
        kolom={[{ k: 'nama', judul: 'Nama' }, { k: 'satuan', judul: 'Satuan' }, { k: 'harga_jual', judul: 'Harga jual', kanan: true, sel: (r) => rp(r.harga_jual) }, { k: 'stok_kg', judul: 'Stok', kanan: true, sel: (r) => kg(r.stok_kg) }]}
        isian={[{ k: 'nama', label: 'Nama produk' }, { k: 'satuan', label: 'Satuan', bawaan: 'kg' }, { k: 'harga_jual', label: 'Harga jual', jenis: 'angka' }]} />
    </>
  )
}

function Bon() {
  const spbu = useSpbu()
  const [pilih, setPilih] = useState<{ id: string; nama: string }>()
  const saldo = useData(async () => {
    const [s, n] = await Promise.all([
      semua(() => supabase.from('v_saldo_bon').select('*').eq('spbu_id', spbu!).order('nelayan_id')),
      semua(() => supabase.from('nelayan').select('id,nama,kode_nelayan').order('id')),
    ])
    return s.map((x) => ({ ...x, saldo_rp: Number(x.saldo_rp), ...n.find((y) => y.id === x.nelayan_id) }))
  }, [spbu])
  const riwayat = useData<any[]>(async () => pilih
    ? ok(supabase.from('bon_nelayan').select('*').eq('spbu_id', spbu!).eq('nelayan_id', pilih.id).order('waktu', { ascending: false }).limit(500))
    : [], [spbu, pilih?.id])
  return (
    <>
      {pilih && (
        <Modal judul={`Riwayat bon: ${pilih.nama}`} tutup={() => setPilih(undefined)}>
          <Tabel data={riwayat.data ?? []} kolom={[
            { k: 'waktu', judul: 'Waktu', sel: (r) => waktu(r.waktu) }, { k: 'sumber_tabel', judul: 'Sumber', sel: (r) => r.sumber_tabel.replace(/_/g, ' ') },
            { k: 'debit_rp', judul: 'Utang bertambah', kanan: true, sel: (r) => rp(r.debit_rp) }, { k: 'kredit_rp', judul: 'Utang berkurang', kanan: true, sel: (r) => rp(r.kredit_rp) },
          ]} />
        </Modal>
      )}
      <Kartu judul="Buku bon: saldo per nelayan">
        <Keadaan {...saldo} />
        <Tabel data={saldo.data ?? []} kolom={[
          { k: 'kode_nelayan', judul: 'Kode' }, { k: 'nama', judul: 'Nama' },
          { k: 'saldo_rp', judul: 'Saldo', kanan: true, sel: (r: any) => rp(r.saldo_rp) },
          { k: '_a', judul: '', sel: (r: any) => <button className="btn-garis" onClick={() => setPilih({ id: r.nelayan_id, nama: r.nama })}>Riwayat</button> },
        ]} />
      </Kartu>
    </>
  )
}

function Override() {
  const spbu = useSpbu()
  const aksi = useAksi()
  const d = useData(async () => {
    const m = await ok<any[]>(supabase.from('sync_masalah').select('*').eq('spbu_id', spbu!).order('diajukan_at', { ascending: false }).limit(200))
    const [n, p] = await Promise.all([
      semua(() => supabase.from('nelayan').select('id,nama,kode_nelayan').order('id')),
      ok<any[]>(supabase.from('profiles').select('id,nama').eq('spbu_id', spbu!)),
    ])
    return m.map((x) => ({
      ...x,
      nelayan: n.find((y) => y.id === x.payload.nelayan_id),
      petugas: p.find((y) => y.id === x.diajukan_oleh)?.nama ?? '-',
    }))
  }, [spbu])

  const putuskan = async (id: string, setuju: boolean) => {
    const alasan = await tanya({ judul: setuju ? 'Setujui override?' : 'Tolak pengajuan?', label: setuju ? 'Alasan menyetujui' : 'Alasan menolak', ya: setuju ? 'Setujui' : 'Tolak', bahaya: !setuju })
    if (alasan === null) return
    void aksi.jalankan(async () => {
      await ok(supabase.rpc('putuskan_override', { p_id: id, p_setuju: setuju, p_alasan: alasan }))
      d.muatUlang()
    }, setuju ? 'Override disetujui dan dicatat.' : 'Ditolak.')
  }
  const terbuka = d.data?.filter((m) => m.status === 'conflict' || m.status === 'rejected') ?? []

  return (
    <>
      <Kartu judul="Perlu keputusan">
        <Keadaan {...d} />
        <div className="space-y-2">
          {terbuka.map((m) => (
            <div key={m.id} className="rounded-lg border border-slate-300 p-3">
              <div className="flex items-start justify-between gap-2">
                <b>{m.nelayan ? `${m.nelayan.nama} (${m.nelayan.kode_nelayan})` : m.tipe}</b>
                <Lencana status={m.status} />
              </div>
              <p className="text-sm">
                {m.tipe.replace(/_/g, ' ')}{m.payload.liter ? ` · ${liter(m.payload.liter)}` : ''} · input {m.petugas} · {waktu(m.payload.waktu_transaksi ?? m.diajukan_at)}
              </p>
              <p className="text-sm font-semibold text-red-800">{m.alasan}</p>
              <div className="mt-2 flex gap-2">
                {m.tipe === 'transaksi_bbm' && m.status === 'conflict' && <button className="btn-utama" disabled={aksi.sibuk} onClick={() => putuskan(m.id, true)}>Setujui override</button>}
                <button className="btn-garis" disabled={aksi.sibuk} onClick={() => putuskan(m.id, false)}>{m.status === 'rejected' ? 'Tandai selesai' : 'Tolak'}</button>
              </div>
            </div>
          ))}
          {d.data && !terbuka.length && <p>Tidak ada pengajuan terbuka.</p>}
        </div>
      </Kartu>
      <Kartu judul="Sudah diputuskan">
        <Tabel data={(d.data ?? []).filter((m) => m.status === 'disetujui' || m.status === 'ditolak')} kolom={[
          { k: 'ditangani_at', judul: 'Waktu', sel: (r: any) => waktu(r.ditangani_at) },
          { k: 'nelayan', judul: 'Nelayan', sel: (r: any) => r.nelayan?.nama ?? '-' },
          { k: 'status', judul: 'Keputusan', sel: (r: any) => <Lencana status={r.status} /> }, { k: 'catatan', judul: 'Alasan' },
        ]} />
      </Kartu>
    </>
  )
}

function Transaksi() {
  const spbu = useSpbu()
  const [jenis, setJenis] = useState('transaksi_bbm')
  const aksi = useAksi()
  const d = useData<any[]>(() => ok(supabase.from(jenis).select('*, nelayan(nama,kode_nelayan)').eq('spbu_id', spbu!).is('deleted_at', null)
    .order('waktu_transaksi', { ascending: false }).limit(500)), [spbu, jenis])
  const hapus = async (id: string) => {
    const alasan = await tanya({ judul: 'Hapus transaksi?', label: 'Alasan penghapusan', ya: 'Hapus', bahaya: true })
    if (alasan === null) return
    void aksi.jalankan(async () => { await ok(supabase.rpc('hapus_transaksi', { p_tabel: jenis, p_id: id, p_alasan: alasan })); d.muatUlang() }, 'Dihapus dan tercatat di audit.')
  }
  const lihatFoto = (path: string) => aksi.jalankan(async () => {
    const r = await supabase.storage.from('bukti').createSignedUrl(path, 300)
    if (r.error) throw new Error(r.error.message)
    window.open(r.data.signedUrl, '_blank')
  })
  return (
    <Kartu judul="Semua transaksi SPBU" aksi={
      <select className="input w-auto" aria-label="Jenis transaksi" value={jenis} onChange={(e) => setJenis(e.target.value)}>
        <option value="transaksi_bbm">BBM</option><option value="pembelian_ikan">Pembelian ikan</option><option value="transaksi_perbekalan">Perbekalan</option>
      </select>}>
      <Keadaan {...d} />
      <Tabel data={(d.data ?? []).map((r) => ({ ...r, nama: r.nelayan?.nama }))} kolom={[
        { k: 'waktu_transaksi', judul: 'Waktu', sel: (r) => waktu(r.waktu_transaksi) }, { k: 'nama', judul: 'Nelayan' },
        ...(jenis === 'transaksi_bbm' ? [{ k: 'liter', judul: 'Liter', kanan: true, sel: (r: any) => liter(r.liter) }, { k: 'status_validasi', judul: 'Status', sel: (r: any) => <Lencana status={r.status_validasi} /> }] : []),
        ...(jenis === 'pembelian_ikan' ? [{ k: 'total_kg', judul: 'Berat', kanan: true, sel: (r: any) => kg(r.total_kg) }] : []),
        { k: 'total_rp', judul: 'Total', kanan: true, sel: (r) => rp(r.total_rp) }, { k: 'metode_bayar', judul: 'Bayar', sel: (r) => r.metode_bayar.replace(/_/g, ' ') },
        { k: '_a', judul: '', sel: (r) => (
          <div className="flex gap-1">
            {r.foto_bukti_url && <button className="btn-garis" onClick={() => void lihatFoto(r.foto_bukti_url)}>Foto</button>}
            <button className="btn-garis text-red-700" onClick={() => void hapus(r.id)}>Hapus</button>
          </div>) },
      ]} />
    </Kartu>
  )
}

function Laporan() {
  const spbu = useSpbu()
  const hari = tglWIT()
  const [dari, setDari] = useState(hari.slice(0, 8) + '01')
  const [sampai, setSampai] = useState(hari)
  const aksi = useAksi()

  const ambil = async (jenis: string): Promise<Record<string, unknown>[]> => {
    const a = awalHariISO(dari)
    const b = awalHariISO(tambahHari(sampai, 1))
    const trx = (t: string, kolom: string) => semua(() => supabase.from(t).select(kolom + ', nelayan(kode_nelayan,nama)')
      .eq('spbu_id', spbu!).is('deleted_at', null).gte('waktu_transaksi', a).lt('waktu_transaksi', b).order('waktu_transaksi'))
    const dasar = (r: any) => ({ Waktu: waktu(r.waktu_transaksi), Kode: r.nelayan?.kode_nelayan, Nama: r.nelayan?.nama })
    if (jenis === 'BBM')
      return (await trx('transaksi_bbm', '*')).map((r) => ({ ...dasar(r), BBM: r.jenis_bbm, Liter: Number(r.liter), 'Harga per liter': Number(r.harga_per_liter), Total: Number(r.total_rp), Bayar: r.metode_bayar, Status: r.status_validasi, 'Alasan override': r.alasan_override ?? '' }))
    if (jenis === 'Ikan')
      return (await trx('pembelian_ikan', '*, pembelian_ikan_detail(*)')).flatMap((r) => r.pembelian_ikan_detail.map((d: any) => ({ ...dasar(r), Jenis: d.jenis_ikan, Grade: d.grade, 'Berat kg': Number(d.berat_kg), 'Harga per kg': Number(d.harga_per_kg), Subtotal: Number(d.subtotal_rp), Bayar: r.metode_bayar, 'Potongan bon transaksi': Number(r.potongan_bon_rp), 'Alasan harga': d.alasan_harga ?? '' })))
    if (jenis === 'Perbekalan')
      return (await trx('transaksi_perbekalan', '*, transaksi_perbekalan_detail(*, barang_perbekalan(nama,satuan))')).flatMap((r) => r.transaksi_perbekalan_detail.map((d: any) => ({ ...dasar(r), Barang: d.barang_perbekalan?.nama, Qty: Number(d.qty), Satuan: d.barang_perbekalan?.satuan, 'Harga satuan': Number(d.harga_satuan), Subtotal: Number(d.subtotal_rp), Bayar: r.metode_bayar })))
    const olah = (t: string) => semua(() => supabase.from(t).select('*, produk_olahan(nama)').eq('spbu_id', spbu!).is('deleted_at', null).gte('tanggal', dari).lte('tanggal', sampai).order('tanggal'))
    const [p, j] = await Promise.all([olah('produksi_olahan'), olah('penjualan_olahan')])
    return [
      ...p.map((r) => ({ Jenis: 'Produksi', Tanggal: r.tanggal, Produk: r.produk_olahan?.nama, 'Bahan kg': Number(r.bahan_kg), 'Hasil kg': Number(r.hasil_kg), 'Rendemen %': Number(r.rendemen_persen), 'Terjual kg': '', Total: '', 'Biaya kirim': '', Pembeli: '' })),
      ...j.map((r) => ({ Jenis: 'Penjualan', Tanggal: r.tanggal, Produk: r.produk_olahan?.nama, 'Bahan kg': '', 'Hasil kg': '', 'Rendemen %': '', 'Terjual kg': Number(r.qty_kg), Total: Number(r.total_rp), 'Biaya kirim': Number(r.biaya_kirim_rp), Pembeli: r.pembeli_nama })),
    ]
  }

  return (
    <Kartu judul="Laporan">
      <div className="grid max-w-md grid-cols-2 gap-2">
        <Bidang label="Dari"><input type="date" className="input" value={dari} onChange={(e) => setDari(e.target.value)} /></Bidang>
        <Bidang label="Sampai"><input type="date" className="input" value={sampai} onChange={(e) => setSampai(e.target.value)} /></Bidang>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {([['BBM', Fuel, 'from-sky-600 to-blue-800'], ['Ikan', Fish, 'from-teal-600 to-emerald-800'],
          ['Perbekalan', Package, 'from-amber-600 to-orange-800'], ['Olahan', Factory, 'from-indigo-500 to-violet-800']] as const).map(([j, Ikon, warna]) => (
          <div key={j} className="rounded-2xl border border-slate-200 bg-linear-to-b from-white to-slate-50 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-angkat">
            <span className={`flex size-12 items-center justify-center rounded-2xl bg-linear-to-br text-white shadow-lg ${warna}`}><Ikon className="size-6" aria-hidden /></span>
            <b className="mt-3 mb-3 block text-lg text-navy">{j}</b>
            <div className="grid grid-cols-2 gap-2">
            <button className="btn-utama" disabled={aksi.sibuk} onClick={() => void aksi.jalankan(async () => {
              const baris = await ambil(j)
              if (!baris.length) throw new Error('Tidak ada data pada periode ini.')
              await eksporExcel(`${j}_${dari}_${sampai}`, [{ nama: j, baris }])
            })}>Excel</button>
            <button className="btn-garis" disabled={aksi.sibuk} onClick={() => void aksi.jalankan(async () => eksporCSV(`${j}_${dari}_${sampai}`, await ambil(j)))}>CSV</button>
            </div>
          </div>
        ))}
      </div>
    </Kartu>
  )
}

export default function Spbu() {
  return (
    <Routes>
      <Route element={<Layout menu={[
        { ke: '/spbu', label: 'Dashboard', ikon: LayoutDashboard }, { ke: '/spbu/override', label: 'Override', ikon: ShieldAlert }, { ke: '/spbu/transaksi', label: 'Transaksi', ikon: ArrowLeftRight },
        { ke: '/spbu/stok', label: 'Stok & Olahan', ikon: Boxes }, { ke: '/spbu/master', label: 'Master', ikon: SlidersHorizontal }, { ke: '/spbu/petugas', label: 'Petugas', ikon: UserCog },
        { ke: '/spbu/bon', label: 'Buku Bon', ikon: BookText }, { ke: '/spbu/laporan', label: 'Laporan', ikon: FileDown },
      ]} />}>
      <Route element={<GerbangSpbu />}>
        <Route index element={<DashboardSpbu />} />
        <Route path="override" element={<Override />} />
        <Route path="transaksi" element={<Transaksi />} />
        <Route path="stok" element={<Stok />} />
        <Route path="master" element={<Master />} />
        <Route path="petugas" element={<Pengguna hanyaPetugas />} />
        <Route path="bon" element={<Bon />} />
        <Route path="laporan" element={<Laporan />} />
      </Route>
      </Route>
    </Routes>
  )
}
