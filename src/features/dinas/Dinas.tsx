import { FileText, Fuel, LayoutDashboard, TriangleAlert, Upload, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Layout } from '../../components/Layout'
import { Crud, FormIsian, type Isian } from '../../components/Crud'
import { Tabel } from '../../components/Tabel'
import { Bidang, Kartu, Keadaan, Kpi, Lencana, Pesan, labelDari, useAksi, useData } from '../../components/ui'
import { ok, semua, supabase } from '../../lib/supabase'
import { KOLOM_NELAYAN } from '../../lib/offline/master'
import { angka, bulan, liter, tanggal, waktu } from '../../lib/format'
import { tambahHari, tglWIT } from '../../lib/tanggal'
import { useProfil } from '../auth/AuthProvider'
import { Grafik, kelompokkan } from '../dashboard/Grafik'
import { Impor } from './Impor'
import { Modal, tanya } from '../../components/Dialog'
import { AksesNelayan } from '../nelayan/AksesNelayan'

const nelayanSemua = () => semua(() => supabase.from('nelayan').select(KOLOM_NELAYAN).order('kode_nelayan'))
const kampungSemua = () => ok<any[]>(supabase.from('kampung').select('id,nama').order('nama'))

function Dashboard() {
  const d = useData(async () => {
    await supabase.rpc('tandai_surat_kedaluwarsa')
    const [nelayan, kampung, kuota, bulanan, trx, temuan] = await Promise.all([
      nelayanSemua(), kampungSemua(),
      semua(() => supabase.from('v_kuota_bbm').select('*').order('surat_id')),
      ok<any[]>(supabase.from('v_alokasi_realisasi_bulanan').select('*').order('bulan')),
      semua(() => supabase.from('transaksi_bbm').select('liter,nelayan_id').is('deleted_at', null).neq('status_validasi', 'ditolak').order('id')),
      supabase.from('temuan_verifikasi').select('id', { count: 'exact', head: true }).eq('status', 'terbuka'),
    ])
    return { nelayan, kampung, kuota, bulanan, trx, temuan: temuan.count ?? 0 }
  })
  if (!d.data) return <Keadaan {...d} />
  const x = d.data
  const alokasi = x.kuota.reduce((a, k) => a + Number(k.total_alokasi_liter), 0)
  const realisasi = x.kuota.reduce((a, k) => a + Number(k.terpakai_liter), 0)
  const hari = tglWIT()
  const nama = new Map(x.nelayan.map((n) => [n.id, n]))
  const namaKampung = new Map(x.kampung.map((k) => [k.id, k.nama]))
  const perKampung = kelompokkan(x.trx, (t: any) => namaKampung.get(nama.get(t.nelayan_id)?.kampung_id) ?? 'Tanpa kampung', (t: any) => Number(t.liter))
  const persen = x.kuota.map((k) => Number(k.persen_terpakai))
  const histogram = [
    { rentang: '0%', surat: persen.filter((p) => p === 0).length },
    { rentang: '1–50%', surat: persen.filter((p) => p > 0 && p <= 50).length },
    { rentang: '51–90%', surat: persen.filter((p) => p > 50 && p <= 90).length },
    { rentang: '>90%', surat: persen.filter((p) => p > 90).length },
  ]
  const nol = x.kuota.filter((k) => Number(k.terpakai_liter) === 0 && k.tanggal_terbit < tambahHari(hari, -30))
    .map((k) => ({ ...k, nama: nama.get(k.nelayan_id)?.nama, kode: nama.get(k.nelayan_id)?.kode_nelayan }))
  // Alokasi bulan mendatang tidak ditampilkan
  const grafik = x.bulanan.filter((b) => b.bulan <= hari).slice(-12)
    .map((b) => ({ bulan: bulan(b.bulan), alokasi: Number(b.alokasi_liter), realisasi: Number(b.realisasi_liter) }))

  return (
    <>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Kpi ikon={Users} label="Nelayan terverifikasi" nilai={angka(x.nelayan.filter((n) => n.status_verifikasi === 'terverifikasi').length)} />
        <Kpi ikon={FileText} label="Surat aktif" nilai={angka(x.kuota.length)} />
        <Kpi ikon={Fuel} label="Realisasi vs alokasi (surat aktif)" nilai={alokasi ? angka(Math.round((realisasi / alokasi) * 1000) / 10) + '%' : '-'} ket={`${liter(realisasi)} dari ${liter(alokasi)}`} />
        <Kpi ikon={TriangleAlert} label="Temuan terbuka" nilai={<Link className="underline" to="/dinas/temuan">{angka(x.temuan)}</Link>} />
      </div>
      <Grafik judul="Alokasi vs realisasi per bulan" data={grafik} x="bulan" satuan="L" ket="Alokasi dihitung pada bulan awal tiap periode surat (surat dicabut tidak dihitung)."
        seri={[{ k: 'alokasi', nama: 'Alokasi' }, { k: 'realisasi', nama: 'Realisasi' }]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Grafik judul="Realisasi per kampung" data={perKampung.map((r) => ({ kampung: r.k, liter: r.v }))} x="kampung" satuan="L" seri={[{ k: 'liter', nama: 'Liter' }]} />
        <Grafik judul="Distribusi pemakaian kuota surat aktif" data={histogram} x="rentang" satuan="surat" seri={[{ k: 'surat', nama: 'Jumlah surat' }]} />
      </div>
      <Kartu judul="Surat 0 L lebih dari 30 hari sejak terbit">
        <p className="mb-2 text-sm text-slate-600">Indikasi surat tidak terpakai atau data salah.</p>
        <Tabel data={nol} kosong="Tidak ada." kolom={[
          { k: 'nomor_surat', judul: 'Nomor surat' }, { k: 'kode', judul: 'Kode' }, { k: 'nama', judul: 'Nama' },
          { k: 'tanggal_terbit', judul: 'Terbit', sel: (r: any) => tanggal(r.tanggal_terbit) },
          { k: 'total_alokasi_liter', judul: 'Alokasi total', kanan: true, sel: (r: any) => liter(r.total_alokasi_liter) },
        ]} />
      </Kartu>
    </>
  )
}

function DataNelayan() {
  const profil = useProfil()
  const d = useData(async () => {
    const [nelayan, kampung] = await Promise.all([nelayanSemua(), kampungSemua()])
    return { nelayan, kampung }
  })
  const [edit, setEdit] = useState<any>()
  const [status, setStatus] = useState('')
  const [pilihan, setPilihan] = useState<Set<string>>(new Set())
  const aksi = useAksi()
  if (!d.data) return <Keadaan {...d} />
  const { nelayan, kampung } = d.data
  const namaKampung = (id: string) => kampung.find((k) => k.id === id)?.nama ?? '-'

  const verifikasi = async (ids: string[], s: string) => {
    const catatan = await tanya({ judul: `Verifikasi: ${labelDari(s)}`, pesan: `${ids.length} nelayan`, label: 'Catatan verifikasi', wajib: s !== 'terverifikasi', ya: 'Simpan', bahaya: s === 'ditolak' })
    if (catatan === null) return
    void aksi.jalankan(async () => {
      if (s !== 'terverifikasi' && !catatan.trim()) throw new Error('Catatan wajib diisi.')
      await ok(supabase.from('nelayan').update({ status_verifikasi: s, catatan_verifikasi: catatan || null }).in('id', ids))
      setPilihan(new Set()); setEdit(undefined); d.muatUlang()
    }, 'Status verifikasi diperbarui.')
  }

  const isian: Isian[] = [
    { k: 'nama', label: 'Nama' },
    { k: 'nik', label: edit?.id ? 'NIK baru (kosongkan bila tetap)' : 'NIK 16 digit', wajib: !edit?.id },
    { k: 'jenis_kelamin', label: 'Jenis kelamin', jenis: 'pilihan', opsi: [{ v: 'L', t: 'Laki-laki' }, { v: 'P', t: 'Perempuan' }] },
    { k: 'kampung_id', label: 'Kampung', jenis: 'pilihan', opsi: kampung.map((k) => ({ v: k.id, t: k.nama })) },
    { k: 'alamat', label: 'Alamat', wajib: false },
    { k: 'no_hp', label: 'No. HP', wajib: false },
    { k: 'kelompok_nelayan', label: 'Kelompok nelayan', wajib: false },
  ]
  const simpan = async (v: Record<string, any>) => {
    const r = await ok<any>(supabase.rpc('simpan_nelayan', { p: { ...v, id: edit?.id, nik: v.nik ?? '', alamat: v.alamat ?? '', no_hp: v.no_hp ?? '', kelompok_nelayan: v.kelompok_nelayan ?? '' } }))
    if (!r.ok) throw new Error(r.pesan)
    d.muatUlang()
    setEdit({ ...v, nik: '', id: r.nelayan_id, kode_nelayan: r.kode_nelayan, status_verifikasi: r.status_verifikasi })
  }
  const tampil = nelayan.filter((n) => !status || n.status_verifikasi === status).map((n) => ({ ...n, kampung: namaKampung(n.kampung_id) }))

  return (
    <>
      {edit && (
        <Modal judul={edit.id ? `${edit.kode_nelayan} · ${edit.nama}` : 'Nelayan baru'} tutup={() => setEdit(undefined)} lebar="max-w-4xl">
            {edit.id && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Lencana status={edit.status_verifikasi} />
                {edit.nik_last4 && <span className="text-sm">NIK berakhiran {edit.nik_last4}</span>}
                <button className="btn-utama" onClick={() => verifikasi([edit.id], 'terverifikasi')}>Setujui</button>
                <button className="btn-garis" onClick={() => verifikasi([edit.id], 'perlu_cek')}>Perlu cek</button>
                <button className="btn-garis text-red-700" onClick={() => verifikasi([edit.id], 'ditolak')}>Tolak</button>
              </div>
            )}
            {edit.catatan_verifikasi && <Pesan>Catatan: {edit.catatan_verifikasi}</Pesan>}
            <FormIsian key={edit.id ?? 'baru'} isian={isian} awal={edit.id ? edit : undefined} simpan={simpan} />
          {edit.id && (
            <Crud key={edit.id} judul="Kapal" tabel="kapal" muat={() => supabase.from('kapal').select('*').eq('nelayan_id', edit.id)} tambahan={{ nelayan_id: edit.id }}
              kolom={[{ k: 'nama_kapal', judul: 'Nama' }, { k: 'ukuran_gt', judul: 'GT' }, { k: 'mesin_pk', judul: 'PK' }, { k: 'jumlah_mesin', judul: 'Mesin' }, { k: 'jenis_bbm', judul: 'BBM' }, { k: 'jumlah_abk', judul: 'ABK' }, { k: 'aktif', judul: 'Aktif', sel: (r) => (r.aktif ? 'Ya' : 'Tidak') }]}
              isian={ISIAN_KAPAL} />
          )}
          {edit.id && profil.role === 'super_admin' && <AksesNelayan nelayanId={edit.id} nama={edit.nama} />}
        </Modal>
      )}
      <Kartu judul="Data nelayan" aksi={
        <div className="flex flex-wrap gap-2">
          <select className="input w-auto" aria-label="Filter status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua status</option>
            {['menunggu', 'terverifikasi', 'perlu_cek', 'ditolak'].map((s) => <option key={s} value={s}>{labelDari(s)}</option>)}
          </select>
          {pilihan.size > 0 && <button className="btn-garis" onClick={() => verifikasi([...pilihan], 'terverifikasi')}>Verifikasi {pilihan.size} terpilih</button>}
          <button className="btn-utama" onClick={() => setEdit({})}>+ Tambah</button>
        </div>}>
        <Tabel data={tampil} kolom={[
          { k: '_p', judul: '✓', sel: (r: any) => r.status_verifikasi !== 'terverifikasi' && (
            <input type="checkbox" className="size-6" aria-label={`Pilih ${r.nama}`} checked={pilihan.has(r.id)} onChange={() => setPilihan((s) => { const b = new Set(s); if (!b.delete(r.id)) b.add(r.id); return b })} />) },
          { k: 'kode_nelayan', judul: 'Kode' }, { k: 'nama', judul: 'Nama' }, { k: 'kampung', judul: 'Kampung' },
          { k: 'status_verifikasi', judul: 'Status', sel: (r: any) => <Lencana status={r.status_verifikasi} /> },
          { k: '_a', judul: '', sel: (r: any) => <button className="btn-garis" onClick={() => setEdit(r)}>{profil.role === 'admin_dinas' || profil.role === 'super_admin' ? 'Kelola' : 'Lihat'}</button> },
        ]} />
      </Kartu>
    </>
  )
}

export const ISIAN_KAPAL: Isian[] = [
  { k: 'nama_kapal', label: 'Nama kapal' },
  { k: 'ukuran_gt', label: 'Ukuran GT (di bawah 2)', jenis: 'angka' },
  { k: 'mesin_pk', label: 'Mesin (PK)', jenis: 'angka', bawaan: '15' },
  { k: 'jumlah_mesin', label: 'Jumlah mesin', jenis: 'angka', bawaan: '1' },
  { k: 'jenis_bbm', label: 'Jenis BBM', jenis: 'pilihan', opsi: [{ v: 'pertalite', t: 'Pertalite' }, { v: 'solar', t: 'Solar' }], bawaan: 'pertalite' },
  { k: 'jumlah_abk', label: 'Jumlah ABK', jenis: 'angka', bawaan: '4' },
  { k: 'aktif', label: 'Aktif', jenis: 'centang' },
]

function Surat() {
  const d = useData(async () => {
    const [surat, nelayan, kapal, spbu, trx] = await Promise.all([
      semua(() => supabase.from('surat_rekomendasi').select('*').order('nomor_surat')),
      nelayanSemua(),
      semua(() => supabase.from('kapal').select('id,nama_kapal,nelayan_id').order('id')),
      ok<any[]>(supabase.from('spbu').select('id,nama')),
      semua(() => supabase.from('transaksi_bbm').select('surat_rekomendasi_id,liter').is('deleted_at', null).neq('status_validasi', 'ditolak').order('id')),
    ])
    return { surat, nelayan, kapal, spbu, trx }
  })
  const [edit, setEdit] = useState<any>()
  const [pakai, setPakai] = useState<any>()
  const aksi = useAksi()
  const riwayat = useData<any[]>(async () => pakai
    ? ok(supabase.from('transaksi_bbm').select('*').eq('surat_rekomendasi_id', pakai.id).is('deleted_at', null).order('waktu_transaksi', { ascending: false }))
    : [], [pakai?.id])
  if (!d.data) return <Keadaan {...d} />
  const x = d.data
  const terpakai = new Map(kelompokkan(x.trx, (t: any) => t.surat_rekomendasi_id, (t: any) => Number(t.liter)).map((r) => [r.k, r.v]))
  const baris = x.surat.map((s) => ({ ...s, nama: x.nelayan.find((n) => n.id === s.nelayan_id)?.nama, terpakai: terpakai.get(s.id) ?? 0 }))

  const isian: Isian[] = [
    { k: 'nomor_surat', label: 'Nomor surat' },
    { k: 'nelayan_id', label: 'Nelayan', jenis: 'pilihan', tetap: true, opsi: x.nelayan.map((n) => ({ v: n.id, t: `${n.kode_nelayan} ${n.nama}` })) },
    { k: 'kapal_id', label: 'Kapal', jenis: 'pilihan', wajib: false, opsi: x.kapal.filter((k) => !edit?.id || k.nelayan_id === edit.nelayan_id).map((k) => ({ v: k.id, t: `${k.nama_kapal} (${x.nelayan.find((n) => n.id === k.nelayan_id)?.kode_nelayan})` })) },
    { k: 'spbu_id', label: 'Penyalur', jenis: 'pilihan', opsi: x.spbu.map((s) => ({ v: s.id, t: s.nama })), bawaan: x.spbu[0]?.id },
    { k: 'jenis_bbm', label: 'Jenis BBM', jenis: 'pilihan', opsi: [{ v: 'pertalite', t: 'Pertalite' }, { v: 'solar', t: 'Solar' }], bawaan: 'pertalite' },
    { k: 'sektor', label: 'Sektor', jenis: 'pilihan', opsi: ['Perikanan', 'Transportasi Air'].map((v) => ({ v, t: v })), bawaan: 'Perikanan' },
    { k: 'sub_sektor', label: 'Sub sektor', wajib: false },
    { k: 'alokasi_liter', label: 'Alokasi per periode (liter)', jenis: 'angka' },
    { k: 'satuan_periode', label: 'Satuan periode', jenis: 'pilihan', opsi: [{ v: 'per_minggu', t: 'Per minggu' }, { v: 'per_bulan', t: 'Per bulan' }] },
    { k: 'jumlah_periode', label: 'Jumlah periode', jenis: 'angka' },
    { k: 'berlaku_mulai', label: 'Berlaku mulai', jenis: 'tanggal', bawaan: tglWIT() },
    { k: 'berlaku_sampai', label: 'Berlaku sampai', jenis: 'tanggal' },
  ]
  const simpan = async (v: Record<string, any>) => {
    if (edit.id) {
      const { nelayan_id: _, ...ubah } = v
      await ok(supabase.from('surat_rekomendasi').update(ubah).eq('id', edit.id))
    } else await ok(supabase.from('surat_rekomendasi').insert(v))
    setEdit(undefined); d.muatUlang()
  }
  const cabut = async (s: any) => {
    const alasan = await tanya({ judul: 'Cabut surat?', pesan: s.nomor_surat, label: 'Alasan pencabutan', ya: 'Cabut', bahaya: true })
    if (alasan === null) return
    void aksi.jalankan(async () => {
      if (!alasan.trim()) throw new Error('Alasan pencabutan wajib diisi.')
      await ok(supabase.from('surat_rekomendasi').update({ status: 'dicabut', alasan_pencabutan: alasan }).eq('id', s.id))
      d.muatUlang()
    }, 'Surat dicabut.')
  }

  return (
    <>
      {edit && (
        <Modal judul={edit.id ? `Ubah ${edit.nomor_surat}` : 'Terbitkan surat'} tutup={() => setEdit(undefined)}>
          <FormIsian key={edit.id ?? 'baru'} isian={isian} awal={edit.id ? edit : undefined} simpan={simpan} batal={() => setEdit(undefined)} />
        </Modal>
      )}
      {pakai && (
        <Modal judul={`Pemakaian kuota ${pakai.nomor_surat}`} tutup={() => setPakai(undefined)}>
          <p className="font-semibold">{liter(pakai.terpakai)} dari {liter(pakai.total_alokasi_liter)}</p>
          <Tabel data={riwayat.data ?? []} kolom={[
            { k: 'waktu_transaksi', judul: 'Waktu', sel: (r) => waktu(r.waktu_transaksi) },
            { k: 'liter', judul: 'Liter', kanan: true, sel: (r) => liter(r.liter) },
            { k: 'status_validasi', judul: 'Status', sel: (r) => <Lencana status={r.status_validasi} /> },
            { k: 'alasan_override', judul: 'Alasan override' },
          ]} />
        </Modal>
      )}
      <Kartu judul="Surat rekomendasi" aksi={<button className="btn-utama" onClick={() => setEdit({})}>+ Terbitkan</button>}>
        <Tabel data={baris} kolom={[
          { k: 'nomor_surat', judul: 'Nomor' }, { k: 'nama', judul: 'Nelayan' }, { k: 'jenis_bbm', judul: 'BBM' },
          { k: 'alokasi_liter', judul: 'Alokasi', sel: (r: any) => `${liter(r.alokasi_liter)}/${r.satuan_periode === 'per_minggu' ? 'minggu' : 'bulan'}` },
          { k: 'terpakai', judul: 'Terpakai', kanan: true, sel: (r: any) => `${liter(r.terpakai)} (${angka(Math.round((r.terpakai / r.total_alokasi_liter) * 100))}%)` },
          { k: 'berlaku_sampai', judul: 'Sampai', sel: (r: any) => tanggal(r.berlaku_sampai) },
          { k: 'status', judul: 'Status', sel: (r: any) => <Lencana status={r.status} /> },
          { k: '_a', judul: '', sel: (r: any) => (
            <div className="flex gap-1">
              <button className="btn-garis" onClick={() => setPakai(r)}>Pemakaian</button>
              <button className="btn-garis" onClick={() => setEdit(r)}>Ubah</button>
              {r.status === 'aktif' && <button className="btn-garis text-red-700" onClick={() => void cabut(r)}>Cabut</button>}
            </div>) },
        ]} />
      </Kartu>
    </>
  )
}

const JENIS_TEMUAN = ['nik_ganda', 'nama_ganda_beda_nik', 'nik_luar_wilayah', 'kuota_terlampaui', 'surat_kedaluwarsa', 'transaksi_mencurigakan']

function Temuan() {
  const profil = useProfil()
  const [jenis, setJenis] = useState('')
  const [status, setStatus] = useState('terbuka')
  const aksi = useAksi()
  const d = useData<any[]>(() => {
    let q = supabase.from('temuan_verifikasi').select('*, nelayan(kode_nelayan,nama)').order('created_at', { ascending: false }).limit(1000)
    if (jenis) q = q.eq('jenis', jenis)
    if (status) q = q.eq('status', status)
    return ok(q)
  }, [jenis, status])
  const tindak = async (id: string, s: string) => {
    const catatan = await tanya({ judul: `Tandai temuan: ${labelDari(s)}`, label: 'Catatan tindak lanjut', wajib: false, ya: 'Simpan' })
    if (catatan === null) return
    void aksi.jalankan(async () => {
      await ok(supabase.from('temuan_verifikasi').update({ status: s, catatan, ditangani_oleh: profil.id, ditangani_at: new Date().toISOString() }).eq('id', id))
      d.muatUlang()
    }, 'Temuan diperbarui.')
  }
  return (
    <Kartu judul="Temuan verifikasi">
      <div className="mb-3 grid max-w-lg grid-cols-2 gap-2">
        <Bidang label="Jenis"><select className="input" value={jenis} onChange={(e) => setJenis(e.target.value)}><option value="">Semua</option>{JENIS_TEMUAN.map((j) => <option key={j} value={j}>{labelDari(j)}</option>)}</select></Bidang>
        <Bidang label="Status"><select className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Semua</option>{['terbuka', 'selesai', 'diabaikan'].map((s) => <option key={s} value={s}>{labelDari(s)}</option>)}</select></Bidang>
      </div>
      <Keadaan {...d} />
      <Tabel data={(d.data ?? []).map((t) => ({ ...t, nama: t.nelayan ? `${t.nelayan.kode_nelayan} ${t.nelayan.nama}` : '-' }))} kolom={[
        { k: 'created_at', judul: 'Waktu', sel: (r) => waktu(r.created_at) }, { k: 'jenis', judul: 'Jenis', sel: (r) => labelDari(r.jenis) },
        { k: 'nama', judul: 'Nelayan' }, { k: 'deskripsi', judul: 'Deskripsi' },
        { k: 'status', judul: 'Status', sel: (r) => <><Lencana status={r.status} />{r.catatan && <div className="text-xs">{r.catatan}</div>}</> },
        { k: '_a', judul: '', sel: (r) => r.status === 'terbuka' && (
          <div className="flex gap-1">
            <button className="btn-garis" onClick={() => tindak(r.id, 'selesai')}>Selesai</button>
            <button className="btn-garis" onClick={() => tindak(r.id, 'diabaikan')}>Abaikan</button>
          </div>) },
      ]} />
    </Kartu>
  )
}

function Transaksi() {
  const d = useData<any[]>(() => ok(supabase.from('transaksi_bbm').select('*, nelayan(kode_nelayan,nama)').is('deleted_at', null).order('waktu_transaksi', { ascending: false }).limit(1000)))
  return (
    <Kartu judul="Penyaluran BBM (hanya lihat)">
      <Keadaan {...d} />
      <Tabel data={(d.data ?? []).map((t) => ({ ...t, nama: t.nelayan?.nama }))} kolom={[
        { k: 'waktu_transaksi', judul: 'Waktu', sel: (r) => waktu(r.waktu_transaksi) }, { k: 'nama', judul: 'Nelayan' },
        { k: 'liter', judul: 'Liter', kanan: true, sel: (r) => liter(r.liter) }, { k: 'jenis_bbm', judul: 'BBM' },
        { k: 'status_validasi', judul: 'Status', sel: (r) => <Lencana status={r.status_validasi} /> },
      ]} />
    </Kartu>
  )
}

export default function Dinas() {
  return (
    <Routes>
      <Route element={<Layout menu={[
        { ke: '/dinas', label: 'Dashboard', ikon: LayoutDashboard }, { ke: '/dinas/nelayan', label: 'Nelayan & Kapal', ikon: Users }, { ke: '/dinas/surat', label: 'Surat', ikon: FileText },
        { ke: '/dinas/temuan', label: 'Temuan', ikon: TriangleAlert }, { ke: '/dinas/impor', label: 'Impor Excel', ikon: Upload }, { ke: '/dinas/transaksi', label: 'Penyaluran', ikon: Fuel },
      ]} />}>
        <Route index element={<Dashboard />} />
        <Route path="nelayan" element={<DataNelayan />} />
        <Route path="surat" element={<Surat />} />
        <Route path="temuan" element={<Temuan />} />
        <Route path="impor" element={<Impor />} />
        <Route path="transaksi" element={<Transaksi />} />
      </Route>
    </Routes>
  )
}
