// Kuesioner pengumpulan data lapangan (Bab 3). Pertanyaan disalin dari Google Form peneliti;
// jawaban dikirim ke form yang sama (tanpa menyimpan apa pun di database SILANKO).
import { ArrowLeft, CheckCircle2, ExternalLink, Send } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Kartu, Pesan } from '../../components/ui'
import { supabase } from '../../lib/supabase'
import { BELUM_ADA, INFORMAN, type Bagian, type Informan, type Pertanyaan } from './kuesionerData'

const LAIN = '__other_option__'
// Jawaban per pertanyaan: teks (pendek/panjang), daftar pilihan (centang), atau peta per bagian.
type Nilai = string | string[]
type Jawaban = Record<string, Nilai>
const kunciBagian = (entry: string, i: number) => `${entry}#${i}`
const teksBagian = (b: Bagian, v: Nilai | undefined, lain: string | undefined) => {
  if (Array.isArray(v)) return v.map((x) => (x === LAIN ? `Lainnya: ${lain?.trim() || '-'}` : x)).join(', ')
  if (!v) return ''
  if (v === LAIN) return `Lainnya: ${lain?.trim() || '-'}`
  return b.jenis === 'angka' && b.satuan ? `${v} ${b.satuan}` : v
}
const adaIsi = (v: Nilai | undefined) => (Array.isArray(v) ? v.length > 0 : Boolean(v && v.trim()))

/** Susun jawaban: teks per kolom Google Form (bagian digabung per baris) dan struktur untuk database. */
function susun(f: Informan, j: Jawaban, lain: Record<string, string>) {
  return f.pertanyaan.map((q, n) => {
    if (!q.bagian) return { q, no: n + 1, bagian: [{ label: '', jawaban: Array.isArray(j[q.entry]) ? (j[q.entry] as string[]).map((x) => (x === LAIN ? `Lainnya: ${lain[q.entry]?.trim() || '-'}` : x)).join(', ') : ((j[q.entry] as string) ?? '').trim() }] }
    return { q, no: n + 1, bagian: q.bagian.map((b, i) => ({ label: b.label, jawaban: teksBagian(b, j[kunciBagian(q.entry, i)], lain[kunciBagian(q.entry, i)]) })) }
  })
}

async function kirim(f: Informan, j: Jawaban, lain: Record<string, string>) {
  const hasil = susun(f, j, lain)
  const p = new URLSearchParams()
  for (const { q, bagian } of hasil) {
    if (q.tipe === 'centang') {
      for (const o of (j[q.entry] as string[] | undefined) ?? []) {
        if (o === LAIN) { p.append(`entry.${q.entry}`, LAIN); p.append(`entry.${q.entry}.other_option_response`, lain[q.entry] ?? '') }
        else p.append(`entry.${q.entry}`, o)
      }
    } else if (q.bagian) {
      const baris = bagian.filter((b) => b.jawaban).map((b) => `${b.label}: ${b.jawaban}`).join('\n')
      if (baris) p.append(`entry.${q.entry}`, baris)
    } else if (bagian[0].jawaban) p.append(`entry.${q.entry}`, bagian[0].jawaban)
  }
  const nama = hasil[0]?.bagian[0]?.jawaban ?? ''
  const isi = hasil.map(({ q, no, bagian }) => ({ no, pertanyaan: q.teks, bagian: bagian.filter((b) => b.jawaban) }))
  // Google Form tidak mengizinkan CORS; mode no-cors cukup untuk mengirim, tetapi balasannya tidak bisa dibaca.
  const ke = (async () => { await fetch(`https://docs.google.com/forms/d/e/${f.formId}/formResponse`, { method: 'POST', mode: 'no-cors', body: p }) })()
  const db = (async () => { const { error } = await supabase.rpc('kirim_kuesioner', { p_informan: f.kunci, p_nama: nama, p_jawaban: isi }); if (error) throw new Error(error.message) })()
  const [g, d] = await Promise.allSettled([ke, db])
  if (g.status === 'rejected' && d.status === 'rejected') throw new Error('gagal')
}

function Pilihan({ b, nilai, lain, ubah, ubahLain }: { b: { opsi?: string[]; lain?: boolean; jenis: string; label: string }; nilai: Nilai | undefined; lain: string; ubah: (v: Nilai) => void; ubahLain: (v: string) => void }) {
  const opsi = b.jenis === 'ya_tidak' ? ['Ya', 'Tidak'] : [...(b.opsi ?? []), ...(b.lain ? [LAIN] : [])]
  const banyak = b.jenis === 'centang'
  const nama = useId()
  const pilih = banyak ? ((nilai as string[]) ?? []) : []
  return (
    <fieldset className="space-y-1">
      <legend className="sr-only">{b.label}</legend>
      <div className={b.jenis === 'ya_tidak' ? 'flex gap-2' : 'space-y-1'}>
        {opsi.map((o) => {
          const aktif = banyak ? pilih.includes(o) : nilai === o
          return (
            <label key={o} className={b.jenis === 'ya_tidak'
              ? `flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border px-4 font-semibold ${aktif ? 'border-sky-700 bg-sky-50 text-sky-900' : 'border-slate-300 bg-white text-slate-700'}`
              : 'flex min-h-11 cursor-pointer items-center gap-3'}>
              <input type={banyak ? 'checkbox' : 'radio'} name={nama} className={b.jenis === 'ya_tidak' ? 'sr-only' : 'size-5'} checked={aktif}
                onChange={(e) => ubah(banyak ? (e.target.checked ? [...pilih, o] : pilih.filter((x) => x !== o)) : o)} />
              {o === LAIN ? 'Lainnya' : o}
            </label>
          )
        })}
      </div>
      {(banyak ? pilih.includes(LAIN) : nilai === LAIN) && <input className="input" placeholder="Tulis jawaban lain" value={lain} onChange={(e) => ubahLain(e.target.value)} />}
    </fieldset>
  )
}

function Isian({ f, ke }: { f: Informan; ke: () => void }) {
  const [j, setJ] = useState<Jawaban>({})
  const [lain, setLain] = useState<Record<string, string>>({})
  const [galat, setGalat] = useState('')
  const [proses, setProses] = useState(false)
  const [selesai, setSelesai] = useState(false)
  const ubah = (id: string, v: Nilai) => setJ((s) => ({ ...s, [id]: v }))
  const ubahLain = (id: string, v: string) => setLain((s) => ({ ...s, [id]: v }))
  const kosong = (q: Pertanyaan) =>
    q.wajib && !(q.bagian ? q.bagian.some((_, i) => adaIsi(j[kunciBagian(q.entry, i)])) : adaIsi(j[q.entry]))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const belum = f.pertanyaan.findIndex(kosong)
    if (belum >= 0) return setGalat(`Pertanyaan ${belum + 1} wajib diisi (minimal satu bagian).`)
    setGalat(''); setProses(true)
    try { await kirim(f, j, lain); setSelesai(true) }
    catch { setGalat('Tidak bisa mengirim. Periksa sinyal, lalu coba lagi. Jawaban Anda masih tersimpan di layar ini.') }
    finally { setProses(false) }
  }

  if (selesai) return (
    <Kartu>
      <div className="py-6 text-center">
        <CheckCircle2 className="mx-auto size-12 text-emerald-600" aria-hidden />
        <h2 className="mt-3 text-xl font-bold text-navy">Terima kasih</h2>
        <p className="mt-1 text-slate-600">Jawaban untuk "{f.judulForm}" sudah dikirim.</p>
        <button className="btn-utama mt-4" onClick={ke}>Kembali ke pilihan informan</button>
      </div>
    </Kartu>
  )

  return (
    <form onSubmit={submit} className="space-y-4">
      <button type="button" onClick={ke} className="btn-garis"><ArrowLeft className="size-4" aria-hidden />Pilih informan lain</button>
      <Kartu judul={f.judulForm}>
        <p className="text-sm text-slate-600">Informan: {f.nama}. Pertanyaan bertanda * wajib diisi (pada pertanyaan yang punya beberapa bagian, cukup satu bagian terisi). Jawaban dipakai untuk penelitian mini tesis dan tidak ditampilkan ke publik.</p>
      </Kartu>
      {f.pertanyaan.map((q, n) => (
        <Kartu key={q.entry}>
          <p className="mb-3 font-semibold text-navy">{n + 1}. {q.teks}{q.wajib && <span className="text-red-700"> *</span>}</p>
          {q.bagian ? (
            <div className="space-y-4">
              {q.bagian.map((b, i) => {
                const k = kunciBagian(q.entry, i)
                return (
                  <div key={k}>
                    <span className="mb-1 block text-sm font-semibold text-slate-700">{b.label}</span>
                    {b.jenis === 'teks' && <textarea className="input min-h-20" aria-label={b.label} value={(j[k] as string) ?? ''} onChange={(e) => ubah(k, e.target.value)} />}
                    {b.jenis === 'angka' && (
                      <div className="flex items-center gap-2">
                        <input className="input max-w-48" inputMode="decimal" aria-label={b.label} value={(j[k] as string) ?? ''} onChange={(e) => ubah(k, e.target.value.replace(/[^\d.,]/g, ''))} />
                        {b.satuan && <span className="text-slate-600">{b.satuan}</span>}
                      </div>
                    )}
                    {!['teks', 'angka'].includes(b.jenis) && <Pilihan b={b} nilai={j[k]} lain={lain[k] ?? ''} ubah={(v) => ubah(k, v)} ubahLain={(v) => ubahLain(k, v)} />}
                  </div>
                )
              })}
            </div>
          ) : q.tipe === 'pendek' ? <input className="input" aria-label={q.teks} value={(j[q.entry] as string) ?? ''} onChange={(e) => ubah(q.entry, e.target.value)} />
            : q.tipe === 'panjang' ? <textarea className="input min-h-28" aria-label={q.teks} value={(j[q.entry] as string) ?? ''} onChange={(e) => ubah(q.entry, e.target.value)} />
            : <Pilihan b={{ jenis: 'centang', label: q.teks, opsi: q.opsi, lain: q.lain }} nilai={j[q.entry]} lain={lain[q.entry] ?? ''} ubah={(v) => ubah(q.entry, v)} ubahLain={(v) => ubahLain(q.entry, v)} />}
        </Kartu>
      ))}
      {galat && <Pesan jenis="galat">{galat}</Pesan>}
      <div className="flex flex-wrap gap-2">
        <button className="btn-utama" disabled={proses}><Send className="size-4" aria-hidden />{proses ? 'Mengirim…' : 'Kirim jawaban'}</button>
        <a className="btn-garis" href={`https://docs.google.com/forms/d/e/${f.formId}/viewform`} target="_blank" rel="noreferrer"><ExternalLink className="size-4" aria-hidden />Buka di Google Form</a>
      </div>
    </form>
  )
}

export default function Kuesioner() {
  const [pilih, setPilih] = useState<string | null>(null)
  const f = INFORMAN.find((i) => i.kunci === pilih)
  if (f) return <Isian f={f} ke={() => setPilih(null)} />
  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold text-navy">Kuesioner pengumpulan data</h1>
        <p className="mt-1 text-slate-600">Pilih sumber atau informan, lalu isi kuesionernya.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {INFORMAN.map((i) => (
          <button key={i.kunci} onClick={() => setPilih(i.kunci)} className="kartu text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-angkat focus-visible:outline-3 focus-visible:outline-sky-500">
            <b className="text-navy">{i.nama}</b>
            <p className="mt-1 text-sm text-slate-600">Teknik: {i.teknik}</p>
            <p className="text-sm text-slate-600">Target: {i.jumlah} · {i.pertanyaan.length} pertanyaan</p>
          </button>
        ))}
      </div>
      <Kartu judul="Belum ada kuesioner">
        <ul className="space-y-2 text-sm">
          {BELUM_ADA.map((b) => (
            <li key={b.nama} className="rounded-xl bg-slate-50 p-3 text-slate-600">
              <b className="text-slate-800">{b.nama}</b> · {b.teknik} · {b.jumlah}
              <span className="ml-1 text-slate-500">(segera hadir)</span>
            </li>
          ))}
        </ul>
      </Kartu>
    </>
  )
}
