import { ClipboardList, FlaskConical, Map as IkonPeta, ScrollText, Users } from 'lucide-react'
import { useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Layout } from '../../components/Layout'
import { Crud } from '../../components/Crud'
import { Tabel } from '../../components/Tabel'
import { Bidang, Kartu, Keadaan, Pesan, useAksi, useData } from '../../components/ui'
import { ok, supabase } from '../../lib/supabase'
import { waktu } from '../../lib/format'
import { awalHariISO, tambahHari, tglWIT } from '../../lib/tanggal'
import { Pengguna } from './Pengguna'
import { KuesionerAdmin } from './KuesionerAdmin'
import { konfirmasi, Modal } from '../../components/Dialog'

function Wilayah() {
  const kampung = useData<any[]>(() => ok(supabase.from('kampung').select('*').order('nama')))
  const nama = (id: string) => kampung.data?.find((k) => k.id === id)?.nama ?? '-'
  return (
    <>
      <Crud judul="Kampung" tabel="kampung" muat={() => supabase.from('kampung').select('*').order('nama')} setelahSimpan={kampung.muatUlang}
        kolom={[{ k: 'nama', judul: 'Nama' }, { k: 'distrik', judul: 'Distrik' }, { k: 'kabupaten', judul: 'Kabupaten' }, { k: 'lat', judul: 'Lat' }, { k: 'lng', judul: 'Lng' }]}
        isian={[{ k: 'nama', label: 'Nama' }, { k: 'distrik', label: 'Distrik' }, { k: 'kabupaten', label: 'Kabupaten', bawaan: 'Mimika' },
          { k: 'lat', label: 'Lintang', wajib: false }, { k: 'lng', label: 'Bujur', wajib: false }]} />
      <Crud judul="SPBU" tabel="spbu"
        kolom={[{ k: 'kode_penyalur', judul: 'Kode penyalur' }, { k: 'nama', judul: 'Nama' }, { k: 'kampung_id', judul: 'Kampung', sel: (r) => nama(r.kampung_id) }, { k: 'alamat', judul: 'Alamat' }, { k: 'aktif', judul: 'Aktif', sel: (r) => (r.aktif ? 'Ya' : 'Tidak') }]}
        isian={[{ k: 'kode_penyalur', label: 'Kode penyalur' }, { k: 'nama', label: 'Nama' },
          { k: 'kampung_id', label: 'Kampung', jenis: 'pilihan', opsi: kampung.data?.map((k) => ({ v: k.id, t: k.nama })) ?? [] },
          { k: 'alamat', label: 'Alamat', wajib: false }, { k: 'aktif', label: 'Aktif', jenis: 'centang' }]} />
    </>
  )
}

function Audit() {
  const hari = tglWIT()
  const [f, setF] = useState({ user: '', tabel: '', dari: tambahHari(hari, -7), sampai: hari })
  const [detail, setDetail] = useState<any>()
  const akun = useData<any[]>(() => ok(supabase.from('profiles').select('id,nama').order('nama')))
  const d = useData<any[]>(() => {
    let q = supabase.from('audit_log').select('*').gte('waktu', awalHariISO(f.dari)).lt('waktu', awalHariISO(tambahHari(f.sampai, 1)))
      .order('waktu', { ascending: false }).limit(1000)
    if (f.user) q = q.eq('user_id', f.user)
    if (f.tabel) q = q.eq('tabel', f.tabel)
    return ok(q)
  }, [f])
  const nama = (id: string) => akun.data?.find((a) => a.id === id)?.nama ?? (id ? id.slice(0, 8) : 'sistem')
  const tabel = ['transaksi_bbm', 'pembelian_ikan', 'transaksi_perbekalan', 'nelayan', 'kapal', 'surat_rekomendasi', 'profiles', 'bon_nelayan', 'harga_bbm', 'harga_ikan', 'sync_masalah', 'import_batch', 'temuan_verifikasi', 'auth.users']
  return (
    <>
      {detail && (
        <Modal judul="Rincian perubahan" tutup={() => setDetail(undefined)}>
          <div className="grid gap-2 md:grid-cols-2">
            {(['data_lama', 'data_baru'] as const).map((k) => (
              <div key={k}><b>{k === 'data_lama' ? 'Sebelum' : 'Sesudah'}</b><pre className="max-h-80 overflow-auto rounded bg-slate-100 p-2 text-xs">{JSON.stringify(detail[k], null, 2) ?? '-'}</pre></div>
            ))}
          </div>
        </Modal>
      )}
      <Kartu judul="Audit log">
        <div className="mb-3 grid gap-2 sm:grid-cols-4">
          <Bidang label="Pengguna"><select className="input" value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })}><option value="">Semua</option>{akun.data?.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}</select></Bidang>
          <Bidang label="Tabel"><select className="input" value={f.tabel} onChange={(e) => setF({ ...f, tabel: e.target.value })}><option value="">Semua</option>{tabel.map((t) => <option key={t}>{t}</option>)}</select></Bidang>
          <Bidang label="Dari"><input type="date" className="input" value={f.dari} onChange={(e) => e.target.value && setF({ ...f, dari: e.target.value })} /></Bidang>
          <Bidang label="Sampai"><input type="date" className="input" value={f.sampai} onChange={(e) => e.target.value && setF({ ...f, sampai: e.target.value })} /></Bidang>
        </div>
        <Keadaan {...d} />
        <Tabel data={(d.data ?? []).map((r) => ({ ...r, pengguna: nama(r.user_id) }))} kolom={[
          { k: 'waktu', judul: 'Waktu', sel: (r) => waktu(r.waktu) }, { k: 'pengguna', judul: 'Pengguna' }, { k: 'aksi', judul: 'Aksi' }, { k: 'tabel', judul: 'Tabel' },
          { k: '_a', judul: '', sel: (r) => (r.data_baru || r.data_lama) && <button className="btn-garis" onClick={() => setDetail(r)}>Rincian</button> },
        ]} />
        <p className="text-xs text-slate-600">Maksimal 1.000 baris terbaru.</p>
      </Kartu>
    </>
  )
}

function Dummy() {
  const [n, setN] = useState('30')
  const [bln, setBln] = useState('3')
  const aksi = useAksi()
  const segar = () => window.dispatchEvent(new Event('silanko:dummy'))
  return (
    <Kartu judul="Data dummy">
      <div className="max-w-md space-y-3">
        <Pesan jenis="awas">Data dummy ditandai is_dummy dan memunculkan banner kuning di semua tampilan.</Pesan>
        <div className="grid grid-cols-2 gap-2">
          <Bidang label="Jumlah nelayan"><input className="input" inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} /></Bidang>
          <Bidang label="Bulan transaksi"><input className="input" inputMode="numeric" value={bln} onChange={(e) => setBln(e.target.value)} /></Bidang>
        </div>
        <button className="btn-utama" disabled={aksi.sibuk} onClick={async () => {
          if (!await konfirmasi({ judul: 'Buat data dummy?', pesan: `${n} nelayan dengan transaksi ${bln} bulan ditambahkan ke database.`, ya: 'Buat' })) return
          await aksi.jalankan(async () => {
            await ok(supabase.rpc('buat_data_dummy', { p_nelayan: Number(n), p_bulan: Number(bln) })); segar()
          }, 'Data dummy dibuat.')
        }}>Buat data dummy</button>{' '}
        <button className="btn-bahaya" disabled={aksi.sibuk} onClick={async () => {
          if (!await konfirmasi({ judul: 'Hapus SEMUA data dummy?', pesan: 'Data yang dihapus tidak bisa dikembalikan.', ya: 'Hapus semua', bahaya: true })) return
          await aksi.jalankan(async () => {
            await ok(supabase.rpc('hapus_data_dummy')); segar()
          }, 'Semua data dummy dihapus.')
        }}>Hapus semua data dummy</button>
      </div>
    </Kartu>
  )
}

export default function Admin() {
  return (
    <Routes>
      <Route element={<Layout menu={[{ ke: '/admin', label: 'Pengguna', ikon: Users }, { ke: '/admin/wilayah', label: 'Kampung & SPBU', ikon: IkonPeta }, { ke: '/admin/audit', label: 'Audit', ikon: ScrollText }, { ke: '/admin/kuesioner', label: 'Kuesioner', ikon: ClipboardList }, { ke: '/admin/dummy', label: 'Data dummy', ikon: FlaskConical }]} />}>
        <Route index element={<Pengguna />} />
        <Route path="wilayah" element={<Wilayah />} />
        <Route path="audit" element={<Audit />} />
        <Route path="kuesioner" element={<KuesionerAdmin />} />
        <Route path="dummy" element={<Dummy />} />
      </Route>
    </Routes>
  )
}
