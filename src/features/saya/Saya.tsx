import { Fish, Fuel, Package } from 'lucide-react'
import { Layout } from '../../components/Layout'
import { Ombak } from '../../components/Ombak'
import { Kartu, Keadaan, useData } from '../../components/ui'
import { ok, supabase } from '../../lib/supabase'
import { kg, liter, rp, tanggal, waktu } from '../../lib/format'
import { awalHariISO, tambahHari, tglWIT } from '../../lib/tanggal'
import { useProfil } from '../auth/AuthProvider'
import { Ringkasan } from './Ringkasan'
import { KartuQR, type IdentitasNelayan } from './KartuQR'

export default function Saya() {
  const { nelayan_id } = useProfil()
  const kunci = 'silanko.saya.' + nelayan_id
  const d = useData(async () => {
    // RLS sudah membatasi ke data sendiri
    const sejak = awalHariISO(tambahHari(tglWIT(), -92))
    const ambil = (t: string) => ok<any[]>(supabase.from(t).select('*').is('deleted_at', null).gte('waktu_transaksi', sejak))
    const [ringkasan, kuota, bbm, ikan, bekal, nelayan] = await Promise.all([
      ok<any[]>(supabase.from('v_ringkasan_nelayan').select('*').order('bulan', { ascending: false }).limit(3)),
      ok<any[]>(supabase.from('v_kuota_bbm').select('*')),
      ambil('transaksi_bbm'), ambil('pembelian_ikan'), ambil('transaksi_perbekalan'),
      // akun yang tautan nelayannya terhapus tidak punya kartu
      nelayan_id ? ok<IdentitasNelayan | null>(supabase.from('nelayan').select('kode_nelayan,nama,is_dummy,kampung(nama)').eq('id', nelayan_id).maybeSingle()) : null,
    ])
    const riwayat = [
      ...bbm.filter((x) => x.status_validasi !== 'ditolak').map((x) => ({ id: x.id, w: x.waktu_transaksi, jenis: 'bbm', judul: liter(x.liter), nilai: rp(x.total_rp) })),
      ...ikan.map((x) => ({ id: x.id, w: x.waktu_transaksi, jenis: 'ikan', judul: kg(x.total_kg), nilai: rp(x.total_rp) })),
      ...bekal.map((x) => ({ id: x.id, w: x.waktu_transaksi, jenis: 'bekal', judul: 'Perbekalan', nilai: rp(x.total_rp) })),
    ].sort((a, b) => b.w.localeCompare(a.w))
    const hasil = { nelayan, ringkasan, kuota, riwayat, diambil: new Date().toISOString() }
    localStorage.setItem(kunci, JSON.stringify(hasil))
    return hasil
  }, [nelayan_id])
  // Offline: tampilkan salinan terakhir
  const x = d.data ?? JSON.parse(localStorage.getItem(kunci) ?? 'null')

  return (
    <Layout menu={[]}>
      {!x && <Keadaan {...d} />}
      {x && (
        <div className="mx-auto max-w-md space-y-3">
          <p className="text-xs text-slate-600">Diperbarui {waktu(x.diambil)}</p>
          {x.nelayan && <KartuQR n={x.nelayan} />}
          {x.kuota.map((k: any) => (
            <div key={k.surat_id} className="laut relative overflow-hidden rounded-3xl px-5 pt-6 pb-8 text-center text-white shadow-angkat">
              <Ombak />
              <div className="text-sm text-sky-200">Sisa kuota BBM {k.satuan_periode === 'per_minggu' ? 'minggu' : 'bulan'} ini</div>
              <div className="my-1 text-6xl font-extrabold tracking-tight text-amber-300">{liter(k.kuota_periode_ini)}</div>
              <div className="relative text-xs text-sky-100">Surat {k.nomor_surat}, berlaku sampai {tanggal(k.berlaku_sampai)}</div>
            </div>
          ))}
          <Ringkasan data={x.ringkasan} />
          <Kartu judul="Riwayat 3 bulan">
            {x.riwayat.map((r: any) => (
              <div key={r.id} className="flex items-center gap-3 border-t border-slate-200 py-2 first:border-0">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-navy">{r.jenis === 'bbm' ? <Fuel className="size-5" aria-hidden /> : r.jenis === 'ikan' ? <Fish className="size-5" aria-hidden /> : <Package className="size-5" aria-hidden />}</span>
                <span className="flex-1"><b>{r.judul}</b><br /><span className="text-xs text-slate-600">{waktu(r.w)}</span></span>
                <b>{r.nilai}</b>
              </div>
            ))}
            {!x.riwayat.length && <p>Belum ada transaksi.</p>}
          </Kartu>
        </div>
      )}
    </Layout>
  )
}
