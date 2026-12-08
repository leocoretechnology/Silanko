import { BookText, Fish, Fuel, Package, TrendingUp, Wallet } from 'lucide-react'
import { Kartu } from '../../components/ui'
import { bulan, kg, liter, rp } from '../../lib/format'
import { tglWIT } from '../../lib/tanggal'

/** Ringkasan v_ringkasan_nelayan: bulan berjalan dengan angka besar, lalu bulan sebelumnya */
export function Ringkasan({ data }: { data: any[] }) {
  const ini = data.find((d) => d.bulan === tglWIT().slice(0, 8) + '01') ?? {}
  const saldo = data[0]?.saldo_bon ?? 0
  const angka = [
    [Fuel, 'BBM', liter(ini.liter_bbm ?? 0)],
    [Fish, 'Ikan', kg(ini.kg_ikan ?? 0)],
    [Wallet, 'Pendapatan ikan', rp(ini.pendapatan_ikan)],
    [Package, 'Belanja perbekalan', rp(ini.belanja_perbekalan)],
    [BookText, 'Saldo bon', rp(saldo)],
    [TrendingUp, 'Estimasi margin', rp(ini.estimasi_margin)],
  ] as const
  return (
    <>
      <h2 className="text-lg font-extrabold text-navy">Bulan ini</h2>
      <div className="grid grid-cols-2 gap-2">
        {angka.map(([Ikon, label, nilai]) => (
          <div key={label} className="kartu text-center">
            <span className="mx-auto mb-1 flex size-11 items-center justify-center rounded-2xl bg-linear-to-br from-sky-500 to-blue-700 text-white shadow-lg"><Ikon className="size-6" aria-hidden /></span>
            <div className="text-sm text-slate-500">{label}</div>
            <div className="text-xl font-extrabold break-words text-navy">{nilai}</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-600">Estimasi margin = pendapatan ikan − BBM − perbekalan. Biaya lain (es di luar SPBU, makan, perawatan) belum tercatat.</p>
      {data.length > 0 && (
        <Kartu judul="Per bulan">
          {data.map((d) => (
            <div key={d.bulan} className="border-t border-slate-200 py-2 text-sm first:border-0">
              <b>{bulan(d.bulan)}</b>: {liter(d.liter_bbm)} · {kg(d.kg_ikan)} · {d.jumlah_trip} trip · margin (estimasi) {rp(d.estimasi_margin)}
            </div>
          ))}
        </Kartu>
      )}
    </>
  )
}
