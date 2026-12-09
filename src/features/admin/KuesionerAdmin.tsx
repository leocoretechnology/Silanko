// Hasil kuesioner pengumpulan data (Bab 3). Hanya super_admin; RLS tabel kuesioner_jawaban yang menegakkan.
import { Download, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { konfirmasi, Modal } from '../../components/Dialog'
import { Tabel } from '../../components/Tabel'
import { Bidang, Kartu, Keadaan, Kpi, useAksi, useData } from '../../components/ui'
import { eksporExcel } from '../../lib/ekspor'
import { waktu } from '../../lib/format'
import { ok, semua, supabase } from '../../lib/supabase'
import { INFORMAN } from '../public/kuesionerData'

type Bagian = { label: string; jawaban: string }
type Butir = { no: number; pertanyaan: string; bagian: Bagian[] }
type Baris = { id: string; informan: string; nama_responden: string | null; jawaban: Butir[]; dikirim_at: string }

const namaInforman = (k: string) => INFORMAN.find((i) => i.kunci === k)?.nama ?? k

/** Satu kolom per pertanyaan (bagian digabung per baris), sesuai kolom di Google Form */
function kolomLembar(r: Baris) {
  const h: Record<string, string> = { Waktu: waktu(r.dikirim_at), Nama: r.nama_responden ?? '' }
  for (const b of r.jawaban) {
    h[`${b.no}. ${b.pertanyaan}`.slice(0, 120)] = b.bagian.map((x) => (x.label ? `${x.label}: ${x.jawaban}` : x.jawaban)).join('\n')
  }
  return h
}

export function KuesionerAdmin() {
  const [f, setF] = useState('')
  const [lihat, setLihat] = useState<Baris>()
  const aksi = useAksi()
  const d = useData<Baris[]>(() => semua<Baris>(() => supabase.from('kuesioner_jawaban').select('*').order('dikirim_at', { ascending: false })))
  const semuaData = d.data ?? []
  const tampil = f ? semuaData.filter((r) => r.informan === f) : semuaData

  async function hapus(r: Baris) {
    if (!await konfirmasi({ judul: 'Hapus jawaban ini?', pesan: `Jawaban ${r.nama_responden ?? 'tanpa nama'} (${namaInforman(r.informan)}) dihapus permanen.`, ya: 'Hapus', bahaya: true })) return
    await aksi.jalankan(async () => { await ok(supabase.from('kuesioner_jawaban').delete().eq('id', r.id)); setLihat(undefined); d.muatUlang() }, 'Jawaban dihapus.')
  }

  const unduh = () => aksi.jalankan(async () => {
    const lembar = INFORMAN.map((i) => ({ nama: i.nama.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '), baris: semuaData.filter((r) => r.informan === i.kunci).map(kolomLembar) }))
      .filter((l) => l.baris.length)
    if (!lembar.length) throw new Error('Belum ada jawaban untuk diunduh.')
    await eksporExcel('kuesioner-silanko', lembar.map((l) => ({ ...l, kolom: [...new Set(l.baris.flatMap((b) => Object.keys(b)))] })))
  })

  return (
    <>
      {lihat && (
        <Modal judul={`${namaInforman(lihat.informan)} · ${lihat.nama_responden ?? 'tanpa nama'}`} tutup={() => setLihat(undefined)}>
          <p className="mb-3 text-sm text-slate-600">Dikirim {waktu(lihat.dikirim_at)}</p>
          <div className="space-y-4">
            {lihat.jawaban.map((b) => (
              <div key={b.no}>
                <p className="font-semibold text-navy">{b.no}. {b.pertanyaan}</p>
                {b.bagian.length === 0 && <p className="text-sm text-slate-500">(tidak dijawab)</p>}
                <dl className="mt-1 space-y-1">
                  {b.bagian.map((x, i) => (
                    <div key={i} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                      {x.label && <dt className="text-slate-500">{x.label}</dt>}
                      <dd className="whitespace-pre-wrap font-medium text-slate-800">{x.jawaban}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
          <div className="mt-4"><button className="btn-bahaya" onClick={() => hapus(lihat)}><Trash2 className="size-4" aria-hidden />Hapus jawaban</button></div>
        </Modal>
      )}
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Kpi label="Total jawaban" nilai={semuaData.length} />
        {INFORMAN.map((i) => <Kpi key={i.kunci} label={i.nama} nilai={`${semuaData.filter((r) => r.informan === i.kunci).length} / ${i.jumlah.replace(' orang', '')}`} ket="masuk / target" />)}
      </div>
      <Kartu judul="Jawaban kuesioner" aksi={<button className="btn-garis" disabled={aksi.sibuk} onClick={unduh}><Download className="size-4" aria-hidden />Unduh Excel</button>}>
        <div className="mb-3 max-w-xs">
          <Bidang label="Informan"><select className="input" value={f} onChange={(e) => setF(e.target.value)}><option value="">Semua</option>{INFORMAN.map((i) => <option key={i.kunci} value={i.kunci}>{i.nama}</option>)}</select></Bidang>
        </div>
        <Keadaan {...d} />
        <Tabel kosong="Belum ada jawaban masuk." data={tampil.map((r) => ({ ...r, nama: r.nama_responden ?? '-' }))} kolom={[
          { k: 'dikirim_at', judul: 'Waktu', sel: (r) => waktu(r.dikirim_at) },
          { k: 'informan', judul: 'Informan', sel: (r) => namaInforman(r.informan) },
          { k: 'nama', judul: 'Nama' },
          { k: '_a', judul: '', sel: (r) => <button className="btn-garis" onClick={() => setLihat(r)}>Lihat jawaban</button> },
        ]} />
      </Kartu>
    </>
  )
}
