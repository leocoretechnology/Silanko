import { useState } from 'react'
import { Banknote, BookText, Minus, Package, Plus } from 'lucide-react'
import { KartuTotal, KepalaForm, Pilihan } from '../../components/FormPetugas'
import { Pesan, useAksi } from '../../components/ui'
import { stokBarangLokal } from '../../lib/offline/master'
import { useSync } from '../../lib/sync'
import { angka, rp } from '../../lib/format'
import { useProfil } from '../auth/AuthProvider'
import { CariNelayan } from '../nelayan/CariNelayan'

export function FormPerbekalan() {
  const profil = useProfil()
  const { master, antrean, tambah } = useSync()
  const [nelayanId, setNelayan] = useState('')
  const [keranjang, setKeranjang] = useState<Record<string, number>>({})
  const [metode, setMetode] = useState('tunai')
  const aksi = useAksi()

  const barang = master?.barang.filter((b) => b.spbu_id === profil.spbu_id && b.aktif) ?? []
  const stok = (id: string) => stokBarangLokal(master!, antrean, id)
  const ubah = (id: string, qty: number) => setKeranjang((k) => ({ ...k, [id]: Math.max(0, Math.min(qty, stok(id))) }))
  const detail = barang.filter((b) => keranjang[b.id] > 0)
    .map((b) => ({ barang_id: b.id as string, qty: keranjang[b.id], harga_satuan: Number(b.harga_jual) }))
  const total = detail.reduce((a, d) => a + Math.round(d.qty * d.harga_satuan), 0)

  const simpan = () => aksi.jalankan(async () => {
    const kurang = detail.find((d) => d.qty > stok(d.barang_id))
    if (kurang) throw new Error('Stok tidak cukup.')
    const nama = master!.nelayan.find((n) => n.id === nelayanId)!.nama
    await tambah('transaksi_perbekalan', {
      spbu_id: profil.spbu_id, nelayan_id: nelayanId, waktu_transaksi: new Date().toISOString(),
      metode_bayar: metode, total_rp: total, detail,
    }, `Perbekalan · ${nama} · ${rp(total)}`)
    setKeranjang({}); setNelayan(''); setMetode('tunai')
  }, 'Transaksi perbekalan tersimpan.')

  return (
    <div className="space-y-3">
      <KepalaForm judul="Perbekalan" ket="Sembako dan keperluan melaut" ikon={Package} warna="from-amber-500 to-orange-700" />
      <CariNelayan nilai={nelayanId} pilih={setNelayan} />
      {nelayanId && (
        <>
          <div className="space-y-2">
            {barang.map((b) => (
              <div key={b.id} className={`kartu flex items-center justify-between gap-2 border-2 p-3 transition-colors ${keranjang[b.id] > 0 ? 'border-sky-600 bg-sky-50' : ''}`}>
                <div className="min-w-0">
                  <b className="text-navy">{b.nama}</b>
                  <div className="text-sm font-semibold text-sky-800">{rp(b.harga_jual)}/{b.satuan}</div>
                  <div className="text-xs text-slate-500">stok {angka(stok(b.id))}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" className="btn-garis size-11 rounded-full px-0" aria-label={`Kurangi ${b.nama}`} onClick={() => ubah(b.id, (keranjang[b.id] || 0) - 1)}><Minus className="size-5" aria-hidden /></button>
                  <input className="input w-16 px-1 text-center text-lg font-bold" inputMode="decimal" placeholder="0" aria-label={`Jumlah ${b.nama}`}
                    value={keranjang[b.id] || ''} onChange={(e) => ubah(b.id, Number(e.target.value.replace(',', '.')) || 0)} />
                  <button type="button" className="btn-utama size-11 rounded-full px-0" aria-label={`Tambah ${b.nama}`} onClick={() => ubah(b.id, (keranjang[b.id] || 0) + 1)}><Plus className="size-5" aria-hidden /></button>
                </div>
              </div>
            ))}
            {!barang.length && <p className="kartu">Belum ada barang. Minta pengelola menambahkannya.</p>}
          </div>
          <div className="kartu space-y-3">
            <KartuTotal label="Total belanja" nilai={rp(total)}>{detail.length} jenis barang dipilih</KartuTotal>
            <Pilihan label="Metode bayar" opsi={[['tunai', 'Tunai', Banknote], ['bon', 'Bon', BookText]]}
              input={(n) => ({ name: 'metode', checked: metode === n, onChange: () => setMetode(n) })} />
            {metode === 'bon' && <Pesan jenis="info">Nilai ini menambah saldo bon nelayan.</Pesan>}
            <button className="btn-utama min-h-14 w-full text-lg" disabled={!detail.length || aksi.sibuk} onClick={() => void simpan()}>Simpan</button>
          </div>
        </>
      )}
    </div>
  )
}
