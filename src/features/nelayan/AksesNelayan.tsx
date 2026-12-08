// Cetak kartu nelayan (QR) serta kelola cara nelayan masuk. Dipakai fasilitator dan super admin; butuh internet.
import { KeyRound, Printer, ScanLine } from 'lucide-react'
import { konfirmasi, tanya } from '../../components/Dialog'
import { Kartu, Keadaan, Pesan, useAksi, useData } from '../../components/ui'
import { panggilKelola } from '../../lib/kelola'
import { waktu } from '../../lib/format'
import { cetakKartuNelayan } from './kartuMasuk'

interface Akses { punya_akun: boolean; aktif: boolean | null; username: string | null; kartu_dibuat_at: string | null }

export function AksesNelayan({ nelayanId, nama }: { nelayanId: string; nama: string }) {
  const d = useData<Akses>(() => panggilKelola({ aksi: 'akses', nelayan_id: nelayanId }), [nelayanId])
  const aksi = useAksi()
  const a = d.data
  const lokal = ['localhost', '127.0.0.1'].includes(window.location.hostname)

  const cetak = async () => {
    const pesan = a?.kartu_dibuat_at ? `Kartu lama milik ${nama} tidak bisa lagi dipakai untuk masuk.` : `Siapa pun yang memegang kartu ini bisa melihat data ${nama}.`
    if (!await konfirmasi({ judul: 'Cetak kartu nelayan?', pesan, ya: 'Cetak' })) return
    await aksi.jalankan(async () => {
      await cetakKartuNelayan(await panggilKelola({ aksi: 'kartu', nelayan_id: nelayanId }))
      d.muatUlang()
    }, 'Kartu diunduh. Cetak dan serahkan ke nelayan.')
  }
  const cabut = async () => {
    if (!await konfirmasi({ judul: 'Batalkan kartu?', pesan: 'Kartu tidak bisa dipakai untuk masuk lagi. HP yang sudah masuk belum otomatis keluar.', ya: 'Batalkan kartu', bahaya: true })) return
    await aksi.jalankan(async () => { await panggilKelola({ aksi: 'cabut_kartu', nelayan_id: nelayanId }); d.muatUlang() }, 'Kartu dibatalkan.')
  }
  const aturPin = async () => {
    const pin = await tanya({ judul: 'Atur PIN nelayan', pesan: nama, label: 'PIN baru (6 digit)', rahasia: true, ya: 'Simpan' })
    if (!pin) return
    await aksi.jalankan(async () => { await panggilKelola({ aksi: 'pin_nelayan', nelayan_id: nelayanId, rahasia: pin }); d.muatUlang() }, 'PIN disimpan.')
  }

  return (
    <Kartu judul="Kartu dan akses nelayan">
      <Keadaan {...d} />
      {a && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            {a.punya_akun ? `Username ${a.username}.` : 'Belum punya akun; dibuat otomatis saat kartu dicetak.'}{' '}
            {a.kartu_dibuat_at ? `Kartu dibuat ${waktu(a.kartu_dibuat_at)}.` : 'Belum ada kartu.'}
          </p>
          {a.aktif === false && <Pesan jenis="galat">Akun dinonaktifkan. Hubungi super admin.</Pesan>}
          {lokal && <Pesan jenis="awas">Aplikasi sedang dibuka di komputer lokal. Kartu yang dicetak sekarang tidak bisa dibuka dari HP lain.</Pesan>}
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" className="btn-utama" disabled={aksi.sibuk || a.aktif === false} onClick={() => void cetak()}><Printer className="size-5" aria-hidden />Cetak kartu nelayan</button>
            <button type="button" className="btn-garis" disabled={aksi.sibuk || a.aktif === false} onClick={() => void aturPin()}><KeyRound className="size-5" aria-hidden />Atur PIN</button>
          </div>
          {a.kartu_dibuat_at && (
            <button type="button" className="btn-garis w-full text-red-700" disabled={aksi.sibuk} onClick={() => void cabut()}><ScanLine className="size-5" aria-hidden />Batalkan kartu (hilang)</button>
          )}
        </div>
      )}
    </Kartu>
  )
}
