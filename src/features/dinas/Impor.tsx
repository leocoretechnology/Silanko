import { useState } from 'react'
import { Tabel } from '../../components/Tabel'
import { Bidang, Kartu, Pesan, useAksi, useData } from '../../components/ui'
import { bacaExcel, eksporExcel } from '../../lib/ekspor'
import { ok, supabase } from '../../lib/supabase'
import { waktu } from '../../lib/format'
import { tglWIT } from '../../lib/tanggal'
import { KOLOM_TEMPLATE, periksaBaris, type BarisImpor } from './parser'

export function Impor() {
  const [mulai, setMulai] = useState(tglWIT().slice(0, 8) + '01')
  const [berkas, setBerkas] = useState<{ nama: string; rows: Record<string, string>[] }>()
  const [hasil, setHasil] = useState<{ berhasil: number; gagal: number; error: { baris: string; pesan: string }[] }>()
  const aksi = useAksi()
  const riwayat = useData<any[]>(() => ok(supabase.from('import_batch').select('*').order('waktu', { ascending: false }).limit(20)))

  const pratinjau: BarisImpor[] = berkas ? periksaBaris(berkas.rows, mulai) : []
  const siap = pratinjau.filter((b) => b.data)

  const pilih = (file?: File) => {
    setBerkas(undefined); setHasil(undefined)
    if (!file) return
    void aksi.jalankan(async () => setBerkas({ nama: file.name, rows: await bacaExcel(file, KOLOM_TEMPLATE) }))
  }
  const simpan = () => aksi.jalankan(async () => {
    setHasil(await ok(supabase.rpc('impor_surat', { p_nama_file: berkas!.nama, p_rows: siap.map((b) => b.data) })))
    setBerkas(undefined)
    riwayat.muatUlang()
    window.dispatchEvent(new Event('silanko:dummy'))
  })

  return (
    <>
      <Kartu judul="Impor Rekapitulasi Penerbitan Surat Rekomendasi" aksi={
        <button className="btn-garis" onClick={() => void eksporExcel('Template_Rekap_Surat_Rekomendasi', [{
          nama: 'Rekap', kolom: KOLOM_TEMPLATE,
          baris: [{ No: 1, 'Jenis BBM': 'Pertalite', 'Nomor Surat': 'CONTOH/001', Nama: 'CONTOH (hapus baris ini)', NIK: '9109000000000000', Alamat: 'Kampung Atuka', Sektor: 'Perikanan', 'Sub Sektor': 'Nelayan tangkap', Penyalur: '8699904', 'Alokasi Volume': '150 Liter/Bulan (Total 450 Liter)', Status: 'Aktif', 'Alasan Pencabutan': '' }],
        }])}>Unduh template</button>}>
        <div className="grid max-w-xl gap-3 sm:grid-cols-2">
          <Bidang label="Berlaku mulai (template tidak memuat tanggal)">
            <input type="date" className="input" value={mulai} onChange={(e) => e.target.value && setMulai(e.target.value)} />
          </Bidang>
          <Bidang label="Berkas .xlsx">
            <input type="file" accept=".xlsx" className="input" onChange={(e) => { pilih(e.target.files?.[0]); e.target.value = '' }} />
          </Bidang>
        </div>
      </Kartu>

      {berkas && (
        <Kartu judul={`Pratinjau ${berkas.nama}: ${siap.length} siap, ${pratinjau.length - siap.length} bermasalah`}
          aksi={<button className="btn-utama" disabled={!siap.length || aksi.sibuk} onClick={() => void simpan()}>Simpan {siap.length} baris</button>}>
          <Tabel data={pratinjau.map((b) => ({ ...b.tampil, baris: b.baris, galat: b.galat, peringatan: b.peringatan, urut: b.galat.length * 10 + b.peringatan.length }))} kolom={[
            { k: 'baris', judul: 'Baris' }, { k: 'Nomor Surat', judul: 'Nomor surat' }, { k: 'Nama', judul: 'Nama' }, { k: 'NIK', judul: 'NIK' },
            { k: 'Alokasi Volume', judul: 'Alokasi' },
            { k: 'urut', judul: 'Pemeriksaan', sel: (r: any) => (
              <>
                {r.galat.map((g: string) => <div key={g} className="font-semibold text-red-700">✕ {g}</div>)}
                {r.peringatan.map((p: string) => <div key={p} className="text-amber-800">! {p}</div>)}
                {!r.galat.length && !r.peringatan.length && <span className="text-emerald-700">✓ Siap</span>}
              </>) },
          ]} />
        </Kartu>
      )}

      {hasil && (
        <Kartu judul="Hasil impor">
          <Pesan jenis={hasil.gagal ? 'awas' : 'sukses'}>{hasil.berhasil} surat tersimpan, {hasil.gagal} gagal. Nelayan baru berstatus menunggu verifikasi; periksa menu Temuan.</Pesan>
          <ul className="mt-2 list-inside list-disc text-sm">
            {hasil.error.map((e, i) => <li key={i}>Baris {e.baris}: {e.pesan}</li>)}
          </ul>
        </Kartu>
      )}

      <Kartu judul="Riwayat impor">
        <Tabel data={riwayat.data ?? []} cari={false} kolom={[
          { k: 'waktu', judul: 'Waktu', sel: (r) => waktu(r.waktu) }, { k: 'nama_file', judul: 'Berkas' },
          { k: 'jumlah_baris', judul: 'Baris', kanan: true }, { k: 'jumlah_berhasil', judul: 'Berhasil', kanan: true }, { k: 'jumlah_gagal', judul: 'Gagal', kanan: true },
        ]} />
      </Kartu>
    </>
  )
}
