import Dexie, { type Table } from 'dexie'

export type TipeItem = 'transaksi_bbm' | 'pembelian_ikan' | 'transaksi_perbekalan' | 'rencana_melaut' | 'nelayan' | 'kapal'
export type StatusItem = 'pending' | 'synced' | 'rejected' | 'conflict'

export interface ItemAntrean {
  client_uuid: string
  tipe: TipeItem
  waktu: string
  user_id: string
  status: StatusItem
  alasan?: string | null
  data: Record<string, any>
  /** NIK terenkripsi; dihapus begitu server menjawab */
  nik?: { iv: Uint8Array<ArrayBuffer>; isi: ArrayBuffer }
  foto?: Blob
  ringkas: string
  synced_at?: string
}

export class DbLokal extends Dexie {
  antrean!: Table<ItemAntrean, string>
  master!: Table<{ kunci: string; nilai: any }, string>
  kunci!: Table<{ id: string; key: CryptoKey }, string>

  constructor(nama = 'silanko') {
    super(nama)
    this.version(1).stores({ antrean: 'client_uuid, [user_id+status], waktu', master: 'kunci', kunci: 'id' })
  }
}

export const dbLokal = new DbLokal()
