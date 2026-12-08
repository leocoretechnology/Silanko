import { useEffect, useState } from 'react'
import { Compass } from 'lucide-react'
import { KepalaForm } from '../../components/FormPetugas'
import { Bidang, useAksi } from '../../components/ui'
import { useSync } from '../../lib/sync'
import { keAngka } from '../../lib/format'
import { tglWIT } from '../../lib/tanggal'
import { CariNelayan } from '../nelayan/CariNelayan'

export function FormRencana() {
  const { master, tambah } = useSync()
  const [nelayanId, setNelayan] = useState('')
  const [f, setF] = useState({ kapal: '', tanggal: tglWIT(), hari: '1', bbm: '', bekal: '' })
  const aksi = useAksi()
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const kapal = master?.kapal.filter((k) => k.nelayan_id === nelayanId && k.aktif) ?? []
  const rata = master?.rataBbm.find((r) => r.nelayan_id === nelayanId)?.rata_liter

  useEffect(() => {
    setF((x) => ({ ...x, kapal: kapal[0]?.id ?? '', bbm: rata ? String(rata).replace('.', ',') : '' }))
  }, [nelayanId])

  const simpan = () => aksi.jalankan(async () => {
    const hari = Number(f.hari)
    if (!f.tanggal || !Number.isInteger(hari) || hari < 1) throw new Error('Isi tanggal dan estimasi hari.')
    const nama = master!.nelayan.find((n) => n.id === nelayanId)!.nama
    await tambah('rencana_melaut', {
      nelayan_id: nelayanId, kapal_id: f.kapal || null, tanggal_berangkat: f.tanggal, estimasi_hari: hari,
      estimasi_bbm_liter: f.bbm ? keAngka(f.bbm) : null, estimasi_biaya_perbekalan: f.bekal ? keAngka(f.bekal) : null,
    }, `Rencana melaut ${f.tanggal} · ${nama}`)
    setNelayan('')
  }, 'Rencana melaut tersimpan.')

  return (
    <div className="space-y-3">
      <KepalaForm judul="Rencana Melaut" ket="Jadwal dan estimasi BBM" ikon={Compass} warna="from-indigo-500 to-violet-700" />
      <CariNelayan nilai={nelayanId} pilih={setNelayan} />
      {nelayanId && (
        <form className="kartu space-y-3" onSubmit={(e) => { e.preventDefault(); void simpan() }}>
          <Bidang label="Kapal">
            <select className="input" value={f.kapal} onChange={set('kapal')}>
              <option value="">— tanpa kapal —</option>
              {kapal.map((k) => <option key={k.id} value={k.id}>{k.nama_kapal}</option>)}
            </select>
          </Bidang>
          <div className="grid grid-cols-[3fr_2fr] items-end gap-2">
          <Bidang label="Tanggal berangkat"><input type="date" className="input" value={f.tanggal} onChange={set('tanggal')} /></Bidang>
          <Bidang label="Lama (hari)"><input className="input" inputMode="numeric" value={f.hari} onChange={set('hari')} /></Bidang>
          </div>
          <Bidang label={`Estimasi BBM (liter)${rata ? ' · estimasi dari rata-rata 3 trip terakhir' : ''}`}>
            <input className="input" inputMode="decimal" value={f.bbm} onChange={set('bbm')} />
          </Bidang>
          <Bidang label="Estimasi biaya perbekalan (Rp)"><input className="input" inputMode="numeric" value={f.bekal} onChange={set('bekal')} /></Bidang>
          <button className="btn-utama min-h-14 w-full text-lg" disabled={aksi.sibuk}>Simpan</button>
        </form>
      )}
    </div>
  )
}
