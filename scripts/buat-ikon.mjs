// Membuat ikon PWA 192 & 512 (PNG) tanpa dependensi: latar navy, ikan putih, gelombang kuning.
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

const chunk = (tipe, data) => {
  const isi = Buffer.concat([Buffer.from(tipe), data])
  const out = Buffer.alloc(isi.length + 8)
  out.writeUInt32BE(data.length, 0)
  isi.copy(out, 4)
  out.writeUInt32BE(crc32(isi), isi.length + 4)
  return out
}

function warna(x, y) {
  // koordinat 0..1; isi berada di area aman maskable
  const badan = ((x - 0.46) / 0.24) ** 2 + ((y - 0.45) / 0.14) ** 2 <= 1
  const ekor = x >= 0.64 && x <= 0.8 && Math.abs(y - 0.45) <= (x - 0.64) * 0.9
  const mata = (x - 0.32) ** 2 + (y - 0.42) ** 2 <= 0.025 ** 2
  const gelombang = x > 0.2 && x < 0.8 && Math.abs(y - (0.7 + 0.025 * Math.sin(x * 30))) < 0.025
  if (mata) return [23, 39, 65]
  if (badan || ekor) return [255, 255, 255]
  if (gelombang) return [252, 211, 77]
  return [23, 39, 65]
}

mkdirSync('public', { recursive: true })
for (const n of [192, 512]) {
  const raw = Buffer.alloc(n * (n * 3 + 1))
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) raw.set(warna((x + 0.5) / n, (y + 0.5) / n), y * (n * 3 + 1) + 1 + x * 3)
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(n, 0)
  ihdr.writeUInt32BE(n, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  writeFileSync(`public/ikon-${n}.png`, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]))
}
console.log('Ikon dibuat di public/')
