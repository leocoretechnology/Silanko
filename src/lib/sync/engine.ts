// Mesin sinkronisasi tanpa ketergantungan ke Supabase, agar bisa diuji.
import type { DbLokal, ItemAntrean } from '../offline/db'

export interface ItemKirim { client_uuid: string; tipe: string; waktu: string; data: Record<string, any> }
export interface HasilItem { client_uuid: string; status: 'synced' | 'rejected' | 'conflict' | 'error'; alasan: string | null }

export interface Opsi {
  db: DbLokal
  userId: string
  kirim: (items: ItemKirim[]) => Promise<HasilItem[]>
  /** melengkapi data sebelum dikirim (unggah foto, dekripsi NIK) */
  siapkan?: (item: ItemAntrean) => Promise<Record<string, any>>
  ukuranBatch?: number
}

export async function sinkronkan({ db, userId, kirim, siapkan, ukuranBatch = 50 }: Opsi) {
  const pending = await db.antrean.where('[user_id+status]').equals([userId, 'pending']).toArray()
  pending.sort((a, b) => a.waktu.localeCompare(b.waktu))
  const ringkasan = { synced: 0, rejected: 0, conflict: 0, error: 0 }

  for (let i = 0; i < pending.length; i += ukuranBatch) {
    const batch = pending.slice(i, i + ukuranBatch)
    const items: ItemKirim[] = []
    for (const p of batch)
      items.push({ client_uuid: p.client_uuid, tipe: p.tipe, waktu: p.waktu, data: siapkan ? await siapkan(p) : p.data })

    // Bila jaringan putus di sini, item tetap pending; client_uuid mencegah data ganda saat diulang.
    const hasil = await kirim(items)
    for (const h of hasil) {
      ringkasan[h.status]++
      if (h.status === 'error') continue // gangguan sementara: coba lagi nanti
      await db.antrean.where('client_uuid').equals(h.client_uuid).modify((x: ItemAntrean) => {
        x.status = h.status as ItemAntrean['status']
        x.alasan = h.alasan
        x.synced_at = new Date().toISOString()
        delete x.nik
        delete x.foto
      })
    }
  }
  return ringkasan
}
