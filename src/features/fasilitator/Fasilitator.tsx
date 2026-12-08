import { Compass, Users } from 'lucide-react'
import { useState } from 'react'
import { Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { Layout } from '../../components/Layout'
import { FormIsian, type Isian } from '../../components/Crud'
import { Kartu, Lencana, Pesan, useAksi } from '../../components/ui'
import { useSync } from '../../lib/sync'
import { useProfil } from '../auth/AuthProvider'
import { useData, Keadaan } from '../../components/ui'
import { ok, supabase } from '../../lib/supabase'
import { ISIAN_KAPAL } from '../dinas/Dinas'
import { FormRencana } from '../rencana/FormRencana'
import { Ringkasan } from '../saya/Ringkasan'
import { cetakKartu } from './kartu'
import { Modal } from '../../components/Dialog'
import { AksesNelayan } from '../nelayan/AksesNelayan'

function Daftar() {
  const { master, antrean } = useSync()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const tugas = useTugas()
  if (!master) return <Pesan jenis="awas">Data belum diunduh. Sambungkan internet.</Pesan>
  const kampung = (id: string) => master.kampung.find((k) => k.id === id)?.nama ?? '-'
  const tunggu = antrean.filter((a) => (a.tipe === 'nelayan' || a.tipe === 'kapal') && a.status !== 'synced')
  const daftar = master.nelayan.filter((n) => `${n.nama} ${n.kode_nelayan} ${kampung(n.kampung_id)}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-2">
      <h1 className="text-xl font-extrabold text-navy">Nelayan dampingan ({daftar.length})</h1>
      <button className="btn-utama w-full" onClick={() => nav('/fasilitator/nelayan/baru')}>+ Tambah nelayan</button>
      {tunggu.map((a) => (
        <div key={a.client_uuid} className="kartu">
          <div className="flex justify-between gap-2"><b>{a.ringkas}</b><Lencana status={a.status} /></div>
          {a.alasan && <Pesan jenis="galat">{a.alasan}</Pesan>}
        </div>
      ))}
      {tugas.length === 0 && <Pesan jenis="info">Hanya nelayan di kampung tugas Anda yang tampil.</Pesan>}
      <input className="input" placeholder="Cari nama, kode, kampung" aria-label="Cari nelayan" value={q} onChange={(e) => setQ(e.target.value)} />
      {daftar.slice(0, 100).map((n) => (
        <button key={n.id} className="kartu flex w-full items-center justify-between gap-2 text-left" onClick={() => nav(`/fasilitator/nelayan/${n.id}`)}>
          <span><b>{n.nama}</b><br /><span className="text-sm text-slate-600">{n.kode_nelayan} · {kampung(n.kampung_id)}</span></span>
          <Lencana status={n.status_verifikasi} />
        </button>
      ))}
      {daftar.length > 100 && <p className="text-sm">Menampilkan 100 pertama; persempit pencarian.</p>}
    </div>
  )
}

/** Kampung tugas, disimpan agar form tetap bisa dipakai offline */
function useTugas(): string[] {
  const profil = useProfil()
  const kunci = 'silanko.tugas.' + profil.id
  const d = useData(async () => {
    const t = (await ok<any[]>(supabase.from('fasilitator_kampung').select('kampung_id').eq('fasilitator_id', profil.id))).map((x) => x.kampung_id as string)
    localStorage.setItem(kunci, JSON.stringify(t))
    return t
  }, [profil.id])
  return d.data ?? JSON.parse(localStorage.getItem(kunci) ?? '[]')
}

function FormNelayan() {
  const { id } = useParams()
  const { master, antrean, tambah } = useSync()
  const tugas = useTugas()
  const nav = useNavigate()
  const [kapalEdit, setKapal] = useState<any>()
  const aksi = useAksi()
  if (!master) return <Pesan jenis="awas">Data belum diunduh.</Pesan>

  const baru = id === 'baru'
  // Nelayan yang baru dibuat offline masih ada di antrean
  const antreNelayan = antrean.find((a) => a.tipe === 'nelayan' && a.data.id === id && a.status === 'pending')
  const n = baru ? undefined : (antreNelayan?.data ?? master.nelayan.find((x) => x.id === id))
  if (!baru && !n) return <Pesan>Data sedang diproses atau tidak ditemukan.</Pesan>

  const kapal = [
    ...master.kapal.filter((k) => k.nelayan_id === id),
    ...antrean.filter((a) => a.tipe === 'kapal' && a.data.nelayan_id === id && a.status === 'pending').map((a) => a.data),
  ].filter((k, i, s) => s.findLastIndex((x) => x.id === k.id) === i)

  const isian: Isian[] = [
    { k: 'nama', label: 'Nama' },
    { k: 'nik', label: baru ? 'NIK 16 digit' : 'NIK baru (kosongkan bila tetap)', wajib: baru },
    { k: 'jenis_kelamin', label: 'Jenis kelamin', jenis: 'pilihan', opsi: [{ v: 'L', t: 'Laki-laki' }, { v: 'P', t: 'Perempuan' }] },
    { k: 'kampung_id', label: 'Kampung', jenis: 'pilihan', opsi: master.kampung.filter((k) => !tugas.length || tugas.includes(k.id)).map((k) => ({ v: k.id, t: k.nama })) },
    { k: 'alamat', label: 'Alamat', wajib: false },
    { k: 'no_hp', label: 'No. HP', wajib: false },
    { k: 'kelompok_nelayan', label: 'Kelompok nelayan', wajib: false },
  ]

  const simpan = async (v: Record<string, any>) => {
    const { nik, ...data } = v
    const digit = String(nik ?? '').replace(/\D/g, '')
    if (nik && digit.length !== 16) throw new Error('NIK harus 16 digit.')
    const idBaru = await tambah('nelayan', { ...data, alamat: data.alamat ?? '', no_hp: data.no_hp ?? '', kelompok_nelayan: data.kelompok_nelayan ?? '' },
      `Data nelayan ${data.nama}`, { nik: digit || undefined, id: baru ? undefined : id })
    if (baru) nav(`/fasilitator/nelayan/${idBaru}`, { replace: true })
  }
  const simpanKapal = async (v: Record<string, any>) => {
    if (!(v.ukuran_gt > 0 && v.ukuran_gt < 2)) throw new Error('Ukuran kapal harus di bawah 2 GT.')
    await tambah('kapal', { ...v, nelayan_id: id }, `Kapal ${v.nama_kapal}`, { id: kapalEdit.id })
    setKapal(undefined)
  }
  const kampungNama = master.kampung.find((k) => k.id === n?.kampung_id)?.nama ?? '-'

  return (
    <div className="space-y-3">
      <button className="btn-garis" onClick={() => nav('/fasilitator')}>← Daftar</button>
      <Pesan jenis="awas">Setiap perubahan berstatus “menunggu” sampai diverifikasi dinas.</Pesan>
      {n?.kode_nelayan && (
        <Kartu judul={`${n.kode_nelayan} · ${n.nama}`} aksi={<Lencana status={n.status_verifikasi} />}>
          {n.catatan_verifikasi && <Pesan>Catatan dinas: {n.catatan_verifikasi}</Pesan>}
          <button className="btn-garis w-full" onClick={() => void aksi.jalankan(() => cetakKartu({ ...(n as any), kampung: kampungNama }))}>Cetak kartu nelayan (PDF)</button>
        </Kartu>
      )}
      <Kartu judul={baru ? 'Nelayan baru' : 'Data nelayan'}>
        <FormIsian key={id} isian={isian} awal={n ? { ...n, nik: '' } : undefined} simpan={simpan} />
      </Kartu>
      {!baru && (
        <Kartu judul="Kapal" aksi={<button className="btn-garis" onClick={() => setKapal({})}>+ Kapal</button>}>
          {kapalEdit && (
            <Modal judul={kapalEdit.id ? 'Ubah kapal' : 'Tambah kapal'} tutup={() => setKapal(undefined)}>
              <FormIsian key={kapalEdit.id ?? 'baru'} isian={ISIAN_KAPAL.filter((f) => f.k !== 'aktif')} awal={kapalEdit.id ? kapalEdit : undefined} simpan={simpanKapal} batal={() => setKapal(undefined)} />
            </Modal>
          )}
          {kapal.map((k) => (
            <div key={k.id} className="flex items-center justify-between border-t border-slate-200 py-2">
              <span><b>{k.nama_kapal}</b> · {k.mesin_pk} PK · {k.ukuran_gt} GT</span>
              <button className="btn-garis" onClick={() => setKapal(k)}>Ubah</button>
            </div>
          ))}
        </Kartu>
      )}
      {n?.kode_nelayan && <AksesNelayan nelayanId={id!} nama={n.nama} />}
      {n?.kode_nelayan && <RingkasanOnline nelayanId={id!} />}
    </div>
  )
}

function RingkasanOnline({ nelayanId }: { nelayanId: string }) {
  const d = useData<any[]>(() => ok(supabase.from('v_ringkasan_nelayan').select('*').eq('nelayan_id', nelayanId).order('bulan', { ascending: false }).limit(6)), [nelayanId])
  return (
    <>
      <Keadaan {...d} />
      {d.data && <Ringkasan data={d.data} />}
    </>
  )
}

export default function Fasilitator() {
  return (
    <Routes>
      <Route element={<Layout bawah menu={[{ ke: '/fasilitator', label: 'Nelayan', ikon: Users }, { ke: '/fasilitator/rencana', label: 'Rencana Melaut', ikon: Compass }]} />}>
        <Route index element={<Daftar />} />
        <Route path="nelayan/:id" element={<FormNelayan />} />
        <Route path="rencana" element={<FormRencana />} />
      </Route>
    </Routes>
  )
}
