// Penghubung mesin sinkron ke Supabase: antrean, master, status online, pemicu otomatis.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { dbLokal, type ItemAntrean, type TipeItem } from '../offline/db'
import { unduhMaster, type Master } from '../offline/master'
import { dekripsi, enkripsi } from '../offline/rahasia'
import { ok, supabase } from '../supabase'
import { useProfil } from '../../features/auth/AuthProvider'
import { sentuhSesi } from '../../features/auth/sesi'
import { sinkronkan } from './engine'

interface Ctx {
  online: boolean
  sibuk: boolean
  galat: string
  master: Master | undefined
  antrean: ItemAntrean[]
  sinkronSekarang: () => Promise<void>
  tambah: (tipe: TipeItem, data: Record<string, any>, ringkas: string, ekstra?: { nik?: string; foto?: Blob; id?: string }) => Promise<string>
}
const SyncCtx = createContext<Ctx | null>(null)
export const useSync = () => useContext(SyncCtx)!
export const useSyncOpsional = () => useContext(SyncCtx)

async function siapkan(item: ItemAntrean) {
  const data = { ...item.data }
  if (item.nik) data.nik = await dekripsi(item.nik)
  if (item.foto) {
    const path = `${data.spbu_id}/${item.client_uuid}.jpg`
    const { error } = await supabase.storage.from('bukti').upload(path, item.foto, { contentType: 'image/jpeg' })
    // Foto opsional: transaksi tetap dikirim bila penyimpanan menolak berkas
    if (!error || /exists/i.test(error.message)) data.foto_bukti_url = path
    else if (/fetch|network/i.test(error.message)) throw new Error(error.message)
  }
  return data
}

export function SyncProvider({ children }: { children: ReactNode }) {
  const profil = useProfil()
  const [online, setOnline] = useState(navigator.onLine)
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState('')
  const jalan = useRef(false)
  const ulang = useRef(false)

  const master = useLiveQuery(async () => (await dbLokal.master.get('data'))?.nilai as Master | undefined, [])
  const antrean = useLiveQuery(
    async () => (await dbLokal.antrean.toArray()).filter((a) => a.user_id === profil.id).sort((a, b) => b.waktu.localeCompare(a.waktu)),
    [profil.id], [] as ItemAntrean[],
  )

  const sinkronSekarang = useCallback(async () => {
    if (!navigator.onLine) return
    if (jalan.current) { ulang.current = true; return }
    jalan.current = true
    setSibuk(true)
    try {
      do {
        ulang.current = false
        await sinkronkan({
          db: dbLokal, userId: profil.id, siapkan,
          kirim: async (items) => (await ok<any>(supabase.rpc('sync_batch', { payload: { items } }))).hasil,
        })
        await unduhMaster(profil)
      } while (ulang.current)
      sentuhSesi()
      setGalat('')
      // Item selesai lebih dari 7 hari dibuang agar penyimpanan HP tidak penuh
      const batas = new Date(Date.now() - 7 * 864e5).toISOString()
      await dbLokal.antrean.filter((a) => a.status === 'synced' && a.waktu < batas).delete()
    } catch (e) {
      setGalat((e as Error).message)
    } finally {
      jalan.current = false
      setSibuk(false)
    }
  }, [profil])

  useEffect(() => {
    const on = () => { setOnline(true); void sinkronSekarang() }
    const off = () => setOnline(false)
    const pesanSW = (e: MessageEvent) => e.data === 'sinkron' && void sinkronSekarang()
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    navigator.serviceWorker?.addEventListener('message', pesanSW)
    void sinkronSekarang()
    const t = setInterval(() => void sinkronSekarang(), 5 * 60_000)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
      navigator.serviceWorker?.removeEventListener('message', pesanSW)
      clearInterval(t)
    }
  }, [sinkronSekarang])

  const tambah: Ctx['tambah'] = async (tipe, data, ringkas, ekstra) => {
    const client_uuid = crypto.randomUUID()
    const waktu = new Date().toISOString()
    // Untuk nelayan/kapal, id data = id baris di server (bisa dipakai ulang saat memperbarui)
    const isi = tipe === 'nelayan' || tipe === 'kapal' ? { ...data, id: ekstra?.id ?? client_uuid } : data
    await dbLokal.antrean.add({
      client_uuid, tipe, waktu, user_id: profil.id, status: 'pending', data: isi, ringkas,
      nik: ekstra?.nik ? await enkripsi(ekstra.nik) : undefined, foto: ekstra?.foto,
    })
    // Background Sync bila didukung; service worker hanya membangunkan halaman
    navigator.serviceWorker?.ready.then((r: any) => r.sync?.register('silanko-sinkron')).catch(() => {})
    void sinkronSekarang()
    return client_uuid
  }

  return <SyncCtx.Provider value={{ online, sibuk, galat, master, antrean, sinkronSekarang, tambah }}>{children}</SyncCtx.Provider>
}
