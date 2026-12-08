/**
 * Satu QR di kartu nelayan untuk dua keperluan: `…/kartu?n=<kode nelayan>#<kode rahasia>`.
 * Kamera HP membukanya sebagai login; pemindai petugas cukup mengambil kode nelayan (bisa offline).
 * Kode rahasia ada di bagian # agar tidak tercatat di log server.
 */
export const tautanKartu = (asal: string, token: string, kode: string) => `${asal}/kartu?n=${encodeURIComponent(kode)}#${token}`
export const tokenDariKartu = (teks: string): string | null => /\/kartu(?:\?n=[^#]*)?#([0-9a-f]{64})$/.exec(teks.trim())?.[1] ?? null
/** Kode nelayan dari hasil pindai: kartu baru (tautan) atau QR lama dan QR di HP (isinya kode saja) */
export const kodeDariQR = (teks: string): string => {
  const t = teks.trim()
  const kode = /\/kartu\?n=([^#&]+)#/.exec(t)?.[1]
  return kode ? decodeURIComponent(kode) : t
}
