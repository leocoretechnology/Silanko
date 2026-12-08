import { BookText, Boxes, Factory, Fish, Fuel, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Tabel } from '../../components/Tabel'
import { Kartu, Keadaan, Kpi, Lencana, useData } from '../../components/ui'
import { ok, semua, supabase } from '../../lib/supabase'
import { angka, bulan, kg, liter, rp, tanggal, waktu } from '../../lib/format'
import { awalHariISO, tambahHari, tglWIT } from '../../lib/tanggal'
import { Grafik, kelompokkan } from '../dashboard/Grafik'
import { useSpbu } from './useSpbu'

export function DashboardSpbu() {
  const spbu = useSpbu()
  const d = useData(async () => {
    if (!spbu) return null
    const hari = tglWIT()
    const awalBulan = hari.slice(0, 8) + '01'
    const awal30 = tambahHari(hari, -29)
    const mulai = awal30 < awalBulan ? awal30 : awalBulan
    const q = (t: string, kolom: string) => semua(() => supabase.from(t).select(kolom).eq('spbu_id', spbu).is('deleted_at', null).order('id'))
    const [bbm, ikan, rinci, jual, produksi, bon, stok, kuota, masalah] = await Promise.all([
      semua(() => supabase.from('transaksi_bbm').select('liter,waktu_transaksi,jenis_bbm').eq('spbu_id', spbu).is('deleted_at', null)
        .neq('status_validasi', 'ditolak').gte('waktu_transaksi', awalHariISO(mulai)).order('id')),
      q('pembelian_ikan', 'total_kg,total_rp,waktu_transaksi'),
      semua(() => supabase.from('pembelian_ikan_detail').select('jenis_ikan,berat_kg,pembelian_ikan!inner(spbu_id,waktu_transaksi,deleted_at)')
        .eq('pembelian_ikan.spbu_id', spbu).is('pembelian_ikan.deleted_at', null)
        .gte('pembelian_ikan.waktu_transaksi', awalHariISO(awalBulan)).order('id')),
      q('penjualan_olahan', 'total_rp,tanggal'),
      q('produksi_olahan', 'bahan_kg,hasil_kg,tanggal'),
      semua(() => supabase.from('v_saldo_bon').select('saldo_rp').eq('spbu_id', spbu).order('nelayan_id')),
      ok<any[]>(supabase.from('v_stok_bbm').select('*').eq('spbu_id', spbu)),
      ok<any[]>(supabase.from('v_kuota_bbm').select('nomor_surat,kuota_periode_ini,alokasi_liter,terpakai_periode_ini,nelayan_id').eq('spbu_id', spbu)),
      ok<any[]>(supabase.from('sync_masalah').select('*').eq('spbu_id', spbu).in('status', ['conflict', 'rejected']).order('diajukan_at', { ascending: false })),
    ])
    return { hari, awalBulan, awal30, bbm, ikan, rinci, jual, produksi, bon, stok, kuota, masalah }
  }, [spbu])

  if (!d.data) return <Keadaan {...d} />
  const x = d.data
  const bulanIni = <T,>(a: T[], tgl: (r: T) => string) => a.filter((r) => tgl(r) >= x.awalBulan)
  const jumlah = (a: any[], k: string) => a.reduce((s, r) => s + Number(r[k]), 0)
  const bbmBulan = bulanIni(x.bbm, (r: any) => tglWIT(r.waktu_transaksi))
  const ikanBulan = bulanIni(x.ikan, (r: any) => tglWIT(r.waktu_transaksi))

  const perHari = new Map(kelompokkan(x.bbm.filter((r: any) => tglWIT(r.waktu_transaksi) >= x.awal30), (r: any) => tglWIT(r.waktu_transaksi), (r: any) => Number(r.liter)).map((r) => [r.k, r.v]))
  const grafikBbm = Array.from({ length: 30 }, (_, i) => tambahHari(x.awal30, i)).map((t) => ({ hari: t.slice(8) + '/' + t.slice(5, 7), liter: perHari.get(t) ?? 0 }))
  const grafikIkan = kelompokkan(x.rinci, (r: any) => r.jenis_ikan, (r: any) => Number(r.berat_kg)).map((r) => ({ jenis: r.k, kg: r.v }))
  const bahan = kelompokkan(x.produksi, (r: any) => r.tanggal.slice(0, 7), (r: any) => Number(r.bahan_kg))
  const hasil = new Map(kelompokkan(x.produksi, (r: any) => r.tanggal.slice(0, 7), (r: any) => Number(r.hasil_kg)).map((r) => [r.k, r.v]))
  const grafikRendemen = bahan.map((r) => ({ bulan: bulan(r.k + '-01'), rendemen: Math.round((hasil.get(r.k)! / r.v) * 1000) / 10 }))

  // Stok dibanding rata-rata penyaluran 30 hari
  const stokTipis = x.stok.map((s) => {
    const rata = x.bbm.filter((r: any) => r.jenis_bbm === s.jenis_bbm && tglWIT(r.waktu_transaksi) >= x.awal30)
      .reduce((a: number, r: any) => a + Number(r.liter), 0) / 30
    return { jenis: s.jenis_bbm, stok: Number(s.stok_liter), rata, hari: rata > 0 ? Number(s.stok_liter) / rata : Infinity }
  }).filter((s) => s.hari < 2)
  const hampirHabis = x.kuota.filter((k) => Number(k.terpakai_periode_ini) > 0.9 * Number(k.alokasi_liter))

  const perlu = [
    ...x.masalah.map((m) => ({ jenis: m.status, uraian: `${m.tipe.replace(/_/g, ' ')} · ${m.alasan}`, kapan: waktu(m.diajukan_at) })),
    ...hampirHabis.map((k) => ({ jenis: 'kuota_hampir_habis', uraian: `Surat ${k.nomor_surat}: sisa ${liter(k.kuota_periode_ini)} periode ini`, kapan: tanggal(x.hari) })),
    ...stokTipis.map((s) => ({ jenis: 'stok_tipis', uraian: `Stok ${s.jenis} ${liter(s.stok)}, cukup sekitar ${angka(Math.max(0, s.hari))} hari (estimasi)`, kapan: tanggal(x.hari) })),
  ]

  return (
    <>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        <Kpi ikon={Fuel} label="BBM tersalur bulan ini" nilai={liter(jumlah(bbmBulan, 'liter'))} />
        <Kpi ikon={Boxes} label="Stok BBM" nilai={x.stok.map((s) => <div key={s.jenis_bbm} className="text-xl capitalize">{s.jenis_bbm}: {liter(s.stok_liter)}</div>)} />
        <Kpi ikon={Fish} label="Ikan dibeli bulan ini" nilai={kg(jumlah(ikanBulan, 'total_kg'))} />
        <Kpi ikon={Wallet} label="Nilai pembelian ikan" nilai={rp(jumlah(ikanBulan, 'total_rp'))} ket="bulan ini" />
        <Kpi ikon={Factory} label="Penjualan olahan" nilai={rp(jumlah(bulanIni(x.jual, (r: any) => r.tanggal), 'total_rp'))} ket="bulan ini" />
        <Kpi ikon={BookText} label="Total piutang (bon)" nilai={rp(jumlah(x.bon, 'saldo_rp'))} />
      </div>
      <Kartu judul="Perlu tindakan" aksi={x.masalah.length > 0 && <Link className="btn-garis" to="/spbu/override">Tangani</Link>}>
        <Tabel data={perlu} cari={false} kosong="Tidak ada yang perlu ditindaklanjuti." kolom={[
          { k: 'jenis', judul: 'Jenis', sel: (r) => <Lencana status={r.jenis} /> },
          { k: 'uraian', judul: 'Uraian' }, { k: 'kapan', judul: 'Waktu' },
        ]} />
      </Kartu>
      <Grafik judul="BBM per hari (30 hari)" data={grafikBbm} x="hari" satuan="L" seri={[{ k: 'liter', nama: 'Liter' }]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Grafik judul="Ikan masuk per jenis (bulan ini)" data={grafikIkan} x="jenis" satuan="kg" seri={[{ k: 'kg', nama: 'Berat' }]} />
        <Grafik judul="Rendemen olahan per bulan" data={grafikRendemen} x="bulan" satuan="%" garis seri={[{ k: 'rendemen', nama: 'Rendemen' }]} />
      </div>
    </>
  )
}
