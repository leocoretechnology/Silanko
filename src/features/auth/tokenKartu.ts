/** QR Kartu Masuk berisi alamat `…/kartu#<kode>`; kodenya di bagian # agar tidak tercatat di log server */
export const tautanKartu = (asal: string, token: string) => `${asal}/kartu#${token}`
export const tokenDariKartu = (teks: string): string | null => /\/kartu#([0-9a-f]{64})$/.exec(teks.trim())?.[1] ?? null
