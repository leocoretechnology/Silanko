// Kelola akun (dipakai super admin dan pengelola SPBU). Pembuatan akun lewat Edge Function kelola-user.
import { useState } from 'react'
import { FormIsian, type Isian } from '../../components/Crud'
import { Tabel } from '../../components/Tabel'
import { Kartu, Keadaan, Lencana, useAksi, useData } from '../../components/ui'
import { ok, semua, supabase } from '../../lib/supabase'
import { waktu } from '../../lib/format'
import { NAMA_ROLE, type Role } from '../../lib/types'
import { useProfil } from '../auth/AuthProvider'
import { konfirmasi, Modal, tanya } from '../../components/Dialog'
import { panggilKelola } from '../../lib/kelola'

const PAKAI_PIN: Role[] = ['petugas_spbu', 'fasilitator', 'nelayan']

export function Pengguna({ hanyaPetugas }: { hanyaPetugas?: boolean }) {
  const saya = useProfil()
  const [role, setRole] = useState<Role>('petugas_spbu')
  const [baru, setBaru] = useState(false)
  const [edit, setEdit] = useState<any>()
  const aksi = useAksi()
  const d = useData(async () => {
    const q = supabase.from('profiles').select('*').order('nama')
    const [akun, spbu, kampung, tugas, nelayan] = await Promise.all([
      ok<any[]>(hanyaPetugas ? q.eq('role', 'petugas_spbu') : q),
      ok<any[]>(supabase.from('spbu').select('id,nama')),
      ok<any[]>(supabase.from('kampung').select('id,nama').order('nama')),
      hanyaPetugas ? Promise.resolve([] as any[]) : ok<any[]>(supabase.from('fasilitator_kampung').select('*')),
      hanyaPetugas ? Promise.resolve([] as any[]) : semua(() => supabase.from('nelayan').select('id,kode_nelayan,nama').order('kode_nelayan')),
    ])
    return { akun, spbu, kampung, tugas, nelayan }
  }, [hanyaPetugas])
  if (!d.data) return <Keadaan {...d} />
  const x = d.data

  const pin = PAKAI_PIN.includes(role)
  const isian: Isian[] = [
    { k: 'nama', label: 'Nama lengkap' },
    ...(role === 'nelayan'
      ? [{ k: 'nelayan_id', label: 'Nelayan (kode menjadi username)', jenis: 'pilihan' as const, opsi: x.nelayan.map((n) => ({ v: n.id, t: `${n.kode_nelayan} ${n.nama}` })) }]
      : pin ? [{ k: 'username', label: 'Username (huruf kecil/angka)' }] : [{ k: 'email', label: 'Email' }]),
    { k: 'rahasia', label: pin ? 'PIN 6 digit' : 'Password (min. 8 karakter)' },
    { k: 'no_hp', label: 'No. HP', wajib: false },
    ...(!hanyaPetugas && (role === 'petugas_spbu' || role === 'pengelola_spbu')
      ? [{ k: 'spbu_id', label: 'SPBU', jenis: 'pilihan' as const, opsi: x.spbu.map((s) => ({ v: s.id, t: s.nama })) }] : []),
  ]

  const ubah = (body: Record<string, unknown>, sukses: string) =>
    aksi.jalankan(async () => { await panggilKelola(body); d.muatUlang() }, sukses)

  return (
    <>
      <Kartu judul={hanyaPetugas ? 'Petugas SPBU' : 'Pengguna'} aksi={<button className="btn-utama" onClick={() => setBaru(true)}>+ Tambah akun</button>}>
        {baru && (
          <Modal judul="Tambah akun" tutup={() => setBaru(false)}>
            {!hanyaPetugas && (
              <select className="input max-w-xs" aria-label="Role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {Object.entries(NAMA_ROLE).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            )}
            <FormIsian key={role} isian={isian} batal={() => setBaru(false)} labelSimpan="Buat akun" simpan={async (v) => {
              await panggilKelola({ aksi: 'buat', role, ...v, spbu_id: v.spbu_id ?? saya.spbu_id })
              d.muatUlang()
              setBaru(false)
            }} />
          </Modal>
        )}
        <Tabel data={x.akun} kolom={[
          { k: 'nama', judul: 'Nama' }, { k: 'username', judul: 'Username' },
          { k: 'role', judul: 'Role', sel: (r) => NAMA_ROLE[r.role as Role] },
          { k: 'aktif', judul: 'Status', sel: (r) => <Lencana status={r.aktif ? 'aktif' : 'ditolak'} /> },
          { k: 'last_sync_at', judul: 'Sinkron terakhir', sel: (r) => waktu(r.last_sync_at) },
          { k: '_a', judul: '', sel: (r) => r.id !== saya.id && (
            <div className="flex flex-wrap gap-1">
              <button className="btn-garis" onClick={async () => {
                if (await konfirmasi({ judul: `${r.aktif ? 'Nonaktifkan' : 'Aktifkan'} akun?`, pesan: `${r.nama} (${r.username})`, ya: r.aktif ? 'Nonaktifkan' : 'Aktifkan', bahaya: r.aktif }))
                  await ubah({ aksi: 'aktif', id: r.id, aktif: !r.aktif }, 'Status akun diubah.')
              }}>{r.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
              <button className="btn-garis" onClick={async () => {
                const pin = PAKAI_PIN.includes(r.role)
                const s = await tanya({ judul: pin ? 'Reset PIN' : 'Reset password', pesan: `${r.nama} (${r.username})`, label: pin ? 'PIN baru (6 digit)' : 'Password baru (min. 8)', rahasia: true, ya: 'Simpan' })
                if (s) await ubah({ aksi: 'reset', id: r.id, rahasia: s }, 'PIN/password diperbarui.')
              }}>{PAKAI_PIN.includes(r.role) ? 'Reset PIN' : 'Reset password'}</button>
              {!hanyaPetugas && r.role === 'fasilitator' && <button className="btn-garis" onClick={() => setEdit(r)}>Kampung</button>}
            </div>) },
        ]} />
      </Kartu>
      {edit && (
        <Modal judul={`Kampung tugas: ${edit.nama}`} tutup={() => setEdit(undefined)} lebar="max-w-md">
          {x.kampung.map((k) => {
            const ada = x.tugas.some((t) => t.fasilitator_id === edit.id && t.kampung_id === k.id)
            return (
              <label key={k.id} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="size-6 accent-navy" checked={ada} onChange={() => void aksi.jalankan(async () => {
                  const baris = { fasilitator_id: edit.id, kampung_id: k.id }
                  await ok(ada ? supabase.from('fasilitator_kampung').delete().match(baris) : supabase.from('fasilitator_kampung').insert(baris))
                  d.muatUlang()
                })} />
                {k.nama}
              </label>
            )
          })}
        </Modal>
      )}
    </>
  )
}
