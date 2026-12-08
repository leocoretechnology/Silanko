// Pencarian nelayan (kode, nama, nomor surat, atau QR) dari data master lokal.
import { useMemo, useState } from 'react'
import { BookText, FileText, QrCode, Search, Ship } from 'lucide-react'
import { Lencana, Pesan } from '../../components/ui'
import { pemakaianLokal, saldoBonLokal } from '../../lib/offline/master'
import { useSync } from '../../lib/sync'
import { liter, rp } from '../../lib/format'
import { sisaKuota } from '../bbm/kuota'
import { PindaiQR } from '../../components/PindaiQR'
import { kodeDariQR } from '../auth/tokenKartu'

const inisial = (nama: string) => nama.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase()

export function CariNelayan({ nilai, pilih }: { nilai: string; pilih: (id: string) => void }) {
  const { master, antrean } = useSync()
  const [q, setQ] = useState('')
  const [pindai, setPindai] = useState(false)

  const hasil = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!master || s.length < 2) return []
    return master.nelayan
      .filter((n) => n.nama.toLowerCase().includes(s) || n.kode_nelayan.toLowerCase().includes(s) ||
        master.surat.some((x) => x.nelayan_id === n.id && x.nomor_surat.toLowerCase().includes(s)))
      .slice(0, 8)
  }, [q, master])

  if (!master) return <Pesan jenis="awas">Data master belum diunduh. Sambungkan internet lalu tekan “Sinkron sekarang”.</Pesan>

  const n = master.nelayan.find((x) => x.id === nilai)
  const kampung = (id: string) => master.kampung.find((k) => k.id === id)?.nama ?? '-'

  if (n) {
    const kapal = master.kapal.filter((k) => k.nelayan_id === n.id && k.aktif)
    const surat = master.surat.filter((s) => s.nelayan_id === n.id)
    return (
      <div className="kartu animate-muncul overflow-hidden p-0 motion-reduce:animate-none">
        <div className="flex items-center gap-3 bg-linear-to-r from-sky-50 to-teal-50 p-4">
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-sky-600 to-blue-800 font-bold text-white">{inisial(n.nama)}</span>
          <div className="min-w-0 flex-1">
            <div className="text-lg leading-tight font-extrabold text-navy">{n.nama}</div>
            <div className="mb-1 text-sm text-slate-600">{n.kode_nelayan} · {kampung(n.kampung_id)}</div>
            <Lencana status={n.status_verifikasi} />
          </div>
          <button type="button" className="btn-garis" onClick={() => pilih('')}>Ganti</button>
        </div>
        <dl className="space-y-3 p-4 text-sm">
          <div className="flex gap-3">
            <Ship className="size-5 shrink-0 text-sky-600" aria-hidden />
            <div><dt className="text-xs text-slate-500">Kapal</dt><dd className="font-semibold">{kapal.map((k) => `${k.nama_kapal} (${k.mesin_pk} PK)`).join(', ') || '-'}</dd></div>
          </div>
          <div className="flex gap-3">
            <FileText className="size-5 shrink-0 text-sky-600" aria-hidden />
            <div>
              <dt className="text-xs text-slate-500">Surat aktif</dt>
              <dd>
                {surat.map((s) => (
                  <div key={s.surat_id}>
                    {s.nomor_surat}: sisa <b>{liter(sisaKuota(s, pemakaianLokal(master, antrean, s.surat_id)).sisa)}</b>
                    {s.satuan_periode === 'per_minggu' ? ' minggu ini' : ' bulan ini'}
                  </div>
                ))}
                {!surat.length && '-'}
              </dd>
            </div>
          </div>
          <div className="flex gap-3">
            <BookText className="size-5 shrink-0 text-sky-600" aria-hidden />
            <div><dt className="text-xs text-slate-500">Saldo bon</dt><dd className="text-base font-extrabold text-navy">{rp(saldoBonLokal(master, antrean, n.id))}</dd></div>
          </div>
        </dl>
      </div>
    )
  }

  if (pindai)
    return <PindaiQR tutup={() => setPindai(false)} hasil={(t) => {
      const kode = kodeDariQR(t)
      const cocok = master.nelayan.find((x) => x.kode_nelayan === kode)
      setPindai(false)
      if (cocok) pilih(cocok.id)
      else setQ(kode)
    }} />

  return (
    <div className="space-y-2">
      <div className="kartu space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
          <input className="input min-h-14 rounded-2xl pl-11" placeholder="Kode, nama, atau nomor surat" aria-label="Cari nelayan"
            value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button type="button" className="btn-utama min-h-12 w-full" onClick={() => setPindai(true)}>
          <QrCode className="size-5" aria-hidden />Pindai QR kartu nelayan
        </button>
      </div>
      {hasil.map((x) => (
        <button type="button" key={x.id} className="kartu flex w-full items-center gap-3 text-left transition-all active:scale-[0.98] active:bg-sky-50"
          onClick={() => { pilih(x.id); setQ('') }}>
          <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-sky-800">{inisial(x.nama)}</span>
          <span className="min-w-0 flex-1"><b className="text-navy">{x.nama}</b><br /><span className="text-sm text-slate-600">{x.kode_nelayan} · {kampung(x.kampung_id)}</span></span>
          <Lencana status={x.status_verifikasi} />
        </button>
      ))}
      {q.trim().length >= 2 && !hasil.length && <p className="text-center text-sm text-slate-600">Tidak ditemukan.</p>}
    </div>
  )
}
