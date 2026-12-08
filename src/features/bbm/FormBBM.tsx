import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Banknote, BookText, CircleCheck, Clock, Fish, Fuel, Share2 } from 'lucide-react'
import { KartuTotal, KepalaForm, Pilihan } from '../../components/FormPetugas'
import { Bidang, Pesan, Progres, useAksi } from '../../components/ui'
import { hargaAktif, pemakaianLokal, stokLokal, sudahIsiHariIni } from '../../lib/offline/master'
import { useSync } from '../../lib/sync'
import { keAngka, liter as fl, rp, waktu } from '../../lib/format'
import { useProfil } from '../auth/AuthProvider'
import { CariNelayan } from '../nelayan/CariNelayan'
import { validasiBBM } from './kuota'

/** Perkecil foto agar hemat kuota internet */
async function kompres(file: File): Promise<Blob> {
  const img = await createImageBitmap(file)
  const skala = Math.min(1, 1280 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = img.width * skala
  c.height = img.height * skala
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Foto gagal diproses'))), 'image/jpeg', 0.7))
}

export function FormBBM() {
  const profil = useProfil()
  const { master, antrean, tambah, online } = useSync()
  const [param] = useSearchParams()
  const [nelayanId, setNelayan] = useState('')
  const [kapalId, setKapal] = useState('')
  const [suratId, setSurat] = useState('')
  const [teksLiter, setLiter] = useState('')
  const [metode, setMetode] = useState('tunai')
  const [foto, setFoto] = useState<File>()
  const [struk, setStruk] = useState<{ teks: string; ajuan: boolean } | null>(null)
  const aksi = useAksi()

  const kapalList = master?.kapal.filter((k) => k.nelayan_id === nelayanId && k.aktif) ?? []
  const suratList = master?.surat.filter((s) => s.nelayan_id === nelayanId && (!s.kapal_id || !kapalId || s.kapal_id === kapalId)) ?? []

  // Pilih otomatis bila hanya satu
  useEffect(() => { setKapal(kapalList.length === 1 ? kapalList[0].id : '') }, [nelayanId])
  useEffect(() => { setSurat(suratList.length === 1 ? suratList[0].surat_id : '') }, [nelayanId, kapalId])
  useEffect(() => { if (param.get('nelayan')) setNelayan(param.get('nelayan')!) }, [param])

  const nelayan = master?.nelayan.find((n) => n.id === nelayanId)
  const kapal = kapalList.find((k) => k.id === kapalId)
  const surat = suratList.find((s) => s.surat_id === suratId)
  const jumlah = keAngka(teksLiter) || 0
  const harga = master && surat
    ? Number(hargaAktif<any>(master.hargaBbm, (h) => h.spbu_id === profil.spbu_id && h.jenis_bbm === surat.jenis_bbm)?.harga_per_liter ?? 0)
    : 0
  const total = Math.round(jumlah * harga)

  const v = master && nelayan && kapal && surat
    ? validasiBBM({
        surat, nelayan, kapal, spbu_id: profil.spbu_id!, liter: jumlah,
        lokal: pemakaianLokal(master, antrean, surat.surat_id),
        sudahIsiHariIni: sudahIsiHariIni(master, antrean, nelayan.id, kapal.id),
        stok: stokLokal(master, antrean, surat.jenis_bbm),
      })
    : null
  const boleh = v && !v.galat.length && harga > 0

  const simpan = (ajuan: boolean) => aksi.jalankan(async () => {
    const sekarang = new Date().toISOString()
    await tambah('transaksi_bbm', {
      spbu_id: profil.spbu_id, surat_rekomendasi_id: suratId, nelayan_id: nelayanId, kapal_id: kapalId,
      waktu_transaksi: sekarang, jenis_bbm: surat!.jenis_bbm, liter: jumlah, metode_bayar: metode, total_rp: total,
    }, `BBM ${fl(jumlah)} · ${nelayan!.nama}${ajuan ? ' (ajuan override)' : ''}`, { foto: foto ? await kompres(foto) : undefined })
    setStruk({
      ajuan,
      teks: ['STRUK SILANKO', waktu(sekarang), `${nelayan!.nama} (${nelayan!.kode_nelayan})`, `Surat ${surat!.nomor_surat}`,
        `${surat!.jenis_bbm} ${fl(jumlah)} x ${rp(harga)}`, `Total ${rp(total)} (${metode.replace(/_/g, ' ')})`, `Petugas: ${profil.nama}`].join('\n'),
    })
    setNelayan(''); setLiter(''); setMetode('tunai'); setFoto(undefined)
  })

  if (struk)
    return (
      <div className="animate-muncul space-y-3 motion-reduce:animate-none">
        <div className="kartu overflow-hidden p-0">
          <div role="status" className={`flex flex-col items-center gap-2 p-5 text-center ${struk.ajuan ? 'bg-amber-50 text-amber-950' : 'bg-emerald-50 text-emerald-900'}`}>
            {struk.ajuan ? <Clock className="size-12 text-amber-600" aria-hidden /> : <CircleCheck className="size-12 text-emerald-600" aria-hidden />}
            <p className="text-sm font-semibold">
              {struk.ajuan
                ? 'Diajukan untuk override. BELUM sah sampai disetujui pengelola.'
                : 'Tersimpan di HP. Cek status sinkron di Riwayat.'}
            </p>
          </div>
          <pre className="m-4 rounded-xl border-2 border-dashed border-slate-300 p-4 font-mono text-sm whitespace-pre-wrap">{struk.teks}</pre>
        </div>
        {online && !struk.ajuan && (
          <a className="btn-garis w-full" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(struk.teks)}`}><Share2 className="size-5" aria-hidden />Bagikan via WhatsApp</a>
        )}
        <button className="btn-utama w-full" onClick={() => setStruk(null)}>Transaksi baru</button>
        <Link className="btn-garis w-full" to="/petugas/riwayat">Lihat riwayat</Link>
      </div>
    )

  return (
    <div className="space-y-3">
      <KepalaForm judul="Isi BBM" ket="Validasi surat dan kuota" ikon={Fuel} warna="from-sky-500 to-blue-700" />
      <CariNelayan nilai={nelayanId} pilih={setNelayan} />
      {nelayan && (
        <form className="kartu space-y-3" onSubmit={(e) => { e.preventDefault(); if (boleh && !v!.perluOverride.length) void simpan(false) }}>
          <Bidang label="Kapal">
            <select className="input" value={kapalId} onChange={(e) => setKapal(e.target.value)}>
              <option value="">— pilih kapal —</option>
              {kapalList.map((k) => <option key={k.id} value={k.id}>{k.nama_kapal} ({k.mesin_pk} PK)</option>)}
            </select>
          </Bidang>
          <Bidang label="Surat rekomendasi">
            <select className="input" value={suratId} onChange={(e) => setSurat(e.target.value)}>
              <option value="">— pilih surat —</option>
              {suratList.map((s) => <option key={s.surat_id} value={s.surat_id}>{s.nomor_surat} ({s.jenis_bbm})</option>)}
            </select>
          </Bidang>
          {!suratList.length && <Pesan jenis="galat">Tidak ada surat rekomendasi aktif.</Pesan>}
          <Bidang label="Jumlah liter">
            <input className="input min-h-20 rounded-2xl text-center text-4xl font-extrabold text-navy tabular-nums" inputMode="decimal" placeholder="0" value={teksLiter} onChange={(e) => setLiter(e.target.value)} />
          </Bidang>
          {v && (
            <div className="space-y-1">
              <div className="flex justify-between text-sm font-semibold">
                <span>Sisa kuota periode ini</span><span>{fl(v.sisa)}</span>
              </div>
              <Progres nilai={jumlah} maks={v.sisa} />
            </div>
          )}
          {surat && !harga && <Pesan jenis="galat">Harga BBM belum diatur pengelola.</Pesan>}
          <KartuTotal label="Total bayar" nilai={rp(total)}>{rp(harga)} / L</KartuTotal>
          <Pilihan label="Metode bayar" opsi={[['tunai', 'Tunai', Banknote], ['potong_hasil_ikan', 'Potong hasil ikan', Fish], ['bon', 'Bon', BookText]]}
            input={(n) => ({ name: 'metode', checked: metode === n, onChange: () => setMetode(n) })} />
          <Bidang label="Foto bukti (opsional)">
            <input type="file" accept="image/*" capture="environment" className="input" onChange={(e) => setFoto(e.target.files?.[0])} />
          </Bidang>
          {v?.peringatan.map((p) => <Pesan key={p} jenis="awas">{p}</Pesan>)}
          {v && jumlah > 0 && v.galat.map((g) => <Pesan key={g} jenis="galat">{g}</Pesan>)}
          {jumlah > 0 && v?.perluOverride.map((g) => <Pesan key={g} jenis="galat">Ditolak: {g}</Pesan>)}
          <button className="btn-utama min-h-14 w-full text-lg" disabled={!boleh || v!.perluOverride.length > 0 || aksi.sibuk}>Simpan</button>
          {boleh && v!.perluOverride.length > 0 && (
            <button type="button" className="btn-garis w-full" disabled={aksi.sibuk} onClick={() => void simpan(true)}>
              Ajukan override ke pengelola
            </button>
          )}
        </form>
      )}
    </div>
  )
}
