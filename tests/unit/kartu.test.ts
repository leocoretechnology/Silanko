import { describe, expect, it } from 'vitest'
import { kodeDariQR, tautanKartu, tokenDariKartu } from '../../src/features/auth/tokenKartu'

describe('QR kartu nelayan', () => {
  const token = 'a1'.repeat(32)
  const tautan = tautanKartu('https://silanko.example', token, 'NLY-0033')

  it('satu QR memberi kode rahasia untuk masuk dan kode nelayan untuk petugas', () => {
    expect(tokenDariKartu(tautan)).toBe(token)
    expect(tokenDariKartu(tautanKartu('http://localhost:5180', token, 'NLY-0001') + '\n')).toBe(token)
    expect(kodeDariQR(tautan + '\n')).toBe('NLY-0033')
  })
  it('QR lama dan QR di HP (kode saja) tetap terbaca petugas, tetapi tidak bisa untuk masuk', () => {
    expect(kodeDariQR('NLY-0001 ')).toBe('NLY-0001')
    expect(tokenDariKartu('NLY-0001')).toBeNull()
  })
  it('tautan kartu tanpa kode nelayan tetap bisa untuk masuk (alamat setelah dibersihkan)', () => {
    expect(tokenDariKartu(`https://silanko.example/kartu#${token}`)).toBe(token)
  })
  it('QR lain ditolak', () => {
    for (const t of ['https://contoh.example/', `https://x.example/kartu#${token}zz`, token])
      expect(tokenDariKartu(t)).toBeNull()
  })
})
