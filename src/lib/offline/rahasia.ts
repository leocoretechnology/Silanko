// NIK yang menunggu sinkron disimpan terenkripsi dengan kunci non-extractable milik perangkat.
// ponytail: melindungi dari intip IndexedDB, bukan dari skrip jahat di origin yang sama.
import { dbLokal } from './db'

async function kunci(): Promise<CryptoKey> {
  const ada = await dbLokal.kunci.get('nik')
  if (ada) return ada.key
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  await dbLokal.kunci.put({ id: 'nik', key })
  return key
}

export async function enkripsi(teks: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const isi = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kunci(), new TextEncoder().encode(teks))
  return { iv, isi }
}

export async function dekripsi(x: { iv: Uint8Array<ArrayBuffer>; isi: ArrayBuffer }) {
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: x.iv }, await kunci(), x.isi))
}
