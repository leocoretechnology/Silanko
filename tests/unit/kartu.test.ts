import { describe, expect, it } from 'vitest'
import { tautanKartu, tokenDariKartu } from '../../src/features/auth/tokenKartu'

describe('QR kartu masuk', () => {
  const token = 'a1'.repeat(32)
  it('kode terbaca kembali dari tautan kartu', () => {
    expect(tokenDariKartu(tautanKartu('https://silanko.example', token))).toBe(token)
    expect(tokenDariKartu(tautanKartu('http://localhost:5180', token) + '\n')).toBe(token)
  })
  it('QR lain ditolak', () => {
    for (const t of ['NLY-0001', 'https://contoh.example/', `https://x.example/kartu#${token}zz`, token])
      expect(tokenDariKartu(t)).toBeNull()
  })
})
