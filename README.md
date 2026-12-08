# SILANKO — Sistem Informasi Logistik Nelayan Kokonao

PWA offline-first untuk mencatat BBM bersubsidi, pembelian ikan, perbekalan, dan olahan di SPBU Nelayan Kokonao.
Prototipe penelitian (MVP) Kelompok 2, Mini Tesis MTI, SIMT ITS. **Data contoh = DATA DUMMY.**

**Akses aplikasi:** https://silanko.leocore.id/ (login: https://silanko.leocore.id/masuk)

Teknologi: React + Vite + TypeScript, Tailwind CSS, React Router, vite-plugin-pwa, Dexie, Recharts, TanStack Table,
React Hook Form + Zod, Supabase (PostgreSQL, Auth, RLS, Storage, Edge Functions).

## Struktur

```
supabase/migrations   skema, trigger validasi & audit, RPC (sync_batch dll.), view, RLS
supabase/functions    login-pin (penguncian PIN), kelola-user (buat/reset akun), masuk-kartu (login QR nelayan)
supabase/seed.sql     SPBU, kampung, agregat, harga contoh, akun contoh, data dummy
src/features/*        halaman per fitur/role
src/lib/offline       IndexedDB (antrean, data master)
src/lib/sync          mesin sinkronisasi
tests                 tes unit dan tes database (PostgreSQL via PGlite)
```

## 1. Menjalankan tes (tanpa Supabase)

Butuh Node.js 20+.

```bash
npm install
npm test
```

Tes database menjalankan migrasi dan seed asli di PostgreSQL (PGlite) dengan tiruan skema `auth`.
Yang **tidak** tercakup: Supabase Auth, PostgREST, Storage, Vault, Edge Functions, dan antarmuka di browser.

## 2. Menyiapkan Supabase

### A. Project cloud

1. Buat project di https://supabase.com. Simpan **database password**-nya. Catat *Project URL* dan
   *anon/publishable key* (jangan pernah memakai kunci *secret/service_role* di frontend).
2. Hubungkan Supabase CLI (sudah ada di `devDependencies`):

```bash
npx supabase login
npx supabase link --project-ref <ref-project>
```

3. Jalankan migrasi dan seed. Tanpa `--remote`, CLI 3.x menargetkan database lokal.

```bash
npx supabase db push --remote --include-seed --dry-run   # pratinjau
npx supabase db push --remote --include-seed
```

   Seed membuat rahasia `nik_salt` dan `pin_pepper` secara acak di **Vault**, plus akun dan data contoh.
   Untuk produksi tanpa data contoh: hilangkan `--include-seed`, lalu jalankan hanya blok rahasia, kampung,
   SPBU, dan agregat dari `supabase/seed.sql` di **SQL Editor**.
4. Deploy Edge Functions (`--use-api` = tanpa Docker):

```bash
npx supabase functions deploy login-pin --no-verify-jwt --use-api
npx supabase functions deploy kelola-user --no-verify-jwt --use-api
npx supabase functions deploy masuk-kartu --no-verify-jwt --use-api
npx supabase secrets set ALLOWED_ORIGIN=https://domain-aplikasi-anda   # hanya saat sudah di-deploy
```

5. Authentication → Sign In / Providers: **matikan "Allow new users to sign up"**.

> Jangan mengganti atau menghapus `nik_salt` setelah ada data: pemeriksaan NIK ganda tidak akan cocok lagi.
> Mengganti `pin_pepper` membuat semua PIN harus direset.

### B. Lokal (butuh Docker)

```bash
npx supabase start       # migrasi + seed otomatis
npx supabase functions serve
```

## 3. Menjalankan aplikasi

```bash
cp .env.example .env     # isi URL dan anon key
npm run dev              # http://localhost:5173
npm run build && npm run preview   # uji PWA/offline (service worker hanya aktif di build)
```

## 4. Akun contoh (dari seed — ganti sebelum dipakai sungguhan)

| Role | Login | Password / PIN |
|---|---|---|
| super_admin | admin@silanko.test | `Admin#2026!` |
| admin_dinas | dinas@silanko.test | `Dinas#2026!` |
| pengelola_spbu | pengelola@silanko.test | `Spbu#2026!` |
| petugas_spbu | petugas1 | `123456` |
| fasilitator | fasil1 | `234567` |
| nelayan | kode nelayan pertama, mis. `nly-0001` | `345678` |

Petugas, fasilitator, dan nelayan memakai tab **Username + PIN**.

## 5. Deploy frontend

Panduan lengkap (cPanel, VPS Nginx, Vercel/Netlify, dan daftar periksa): [DEPLOY.md](DEPLOY.md).

**Vercel**: impor repositori, preset Vite, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
**Netlify**: build command `npm run build`, publish `dist`, isi variabel yang sama.
Rewrite SPA sudah disiapkan (`vercel.json`, `public/_redirects`). PWA butuh HTTPS.

Pasang di Android: buka di Chrome → menu → **Tambahkan ke layar utama / Install aplikasi**.

## 6. Uji penerimaan manual

1. Login `petugas1` saat online, tunggu "Data master diperbarui".
2. Aktifkan mode pesawat; catat 5 pengisian BBM (nelayan berbeda) dan 3 setoran ikan.
3. Matikan mode pesawat; semua baris di Riwayat harus menjadi "Tersinkron" tanpa duplikat.
4. Coba liter melebihi kuota → ditolak → "Ajukan override" → login pengelola → menu Override.
5. Login dinas → Impor Excel → unduh template, isi NIK ganda dan NIK `92…` → periksa menu Temuan.

## 7. Asumsi dan keputusan

Teks spesifikasi yang diterima kehilangan beberapa karakter (`/ < > |`). Pembacaannya — **mohon dikonfirmasi**:

| Teks diterima | Dibaca sebagai |
|---|---|
| `ukuran_gt wajib  2` | **kurang dari 2 GT** (`ukuran_gt > 0 and < 2`, di `001_skema.sql`) |
| `selisih  20%` | lebih dari 20% |
| `kuota hampir habis ( 90%)` | terpakai lebih dari 90% kuota periode berjalan |
| `stok BBM  2 hari` | stok kurang dari 2 hari rata-rata penyaluran (30 hari) |
| `kelompok  3 nelayan` | kurang dari 3 nelayan disembunyikan |
| `LiterBulan` | `Liter/Bulan` (parser menerima keduanya) |

Keputusan lain:

**Login dan akun**
- Tambahan di luar spesifikasi awal: **satu QR di kartu nelayan** untuk dua keperluan. Dipindai petugas SPBU, aplikasi
  hanya mengambil kode nelayan (bisa offline). Dipindai kamera HP, nelayan masuk tanpa username dan PIN (QR memuat kode
  acak 256 bit), agar mudah bagi pengguna yang tidak terbiasa dengan teknologi.
  **Risiko:** siapa pun yang memegang atau memotret kartu bisa melihat data nelayan itu (hanya lihat).
  Fasilitator (kampung dampingan) dan super admin bisa mencetak ulang, membatalkan, dan mengatur PIN; mencetak butuh
  internet. Membatalkan kartu mematikan login lewat kartu, tetapi kode nelayannya tetap terbaca petugas, dan HP yang
  sudah masuk tidak otomatis keluar (nonaktifkan akunnya).
- Password Auth untuk akun PIN = HMAC(username:PIN, `pin_pepper`), dihitung di server. Dengan begitu penguncian
  5×/15 menit tidak bisa dilewati dengan memanggil endpoint Auth langsung. Konsekuensinya orang lain yang tahu
  username dapat sengaja mengunci akun itu selama 15 menit.
- Halaman pengelola, dinas, admin, dan nelayan membutuhkan koneksi (halaman nelayan menyimpan salinan terakhir).
  Kerja offline penuh disediakan untuk petugas dan fasilitator.

**Data nelayan**
- NIK hanya dikirim ke server lalu di-hash. Saat fasilitator offline, NIK terpaksa disimpan sementara di HP
  dalam bentuk terenkripsi dan dihapus setelah server menjawab.
- Data dari fasilitator selalu `menunggu`, juga bila NIK di luar 9109 (temuannya tetap dibuat).
  Perubahan oleh fasilitator mengembalikan status ke `menunggu`, sehingga nelayan itu tidak bisa isi BBM sampai diverifikasi.
- Nelayan hasil impor berstatus `menunggu` (atau `perlu_cek`); dinas bisa memverifikasi sekaligus.
- Template impor tidak memuat tanggal, jadi "berlaku mulai" dipilih saat impor.
- NIK ganda saat impor: temuan dibuat; surat tetap disimpan bila namanya sama, ditolak bila namanya berbeda.
- Petugas/pengelola melihat nelayan yang punya surat/transaksi di SPBU-nya, atau belum punya surat sama sekali.

**Transaksi**
- `potong_hasil_ikan` dicatat sebagai utang (debit bon), sama seperti `bon`, agar bisa dipotong saat setor ikan.
- Sisa kuota periode juga dibatasi sisa total surat. Periode memakai waktu transaksi di WIT.
- Override tidak bisa melampaui stok BBM tercatat.
- Konflik/penolakan sinkron disimpan di tabel tambahan `sync_masalah` (antrean "Perlu tindakan").
- Transaksi BBM petugas yang lebih lama dari 14 hari perlu persetujuan pengelola (mencegah memundurkan tanggal).
- Harga BBM dan harga barang selalu diambil server; bila harga berubah saat HP offline, nilai di server yang berlaku.
- Koreksi dari antarmuka = batalkan (soft delete + alasan) lalu input ulang. Aturan hak ubah tetap berlaku di database.
- Surat ditandai `kedaluwarsa` 7 hari setelah lewat masa berlaku (saat dashboard dinas dibuka), agar transaksi
  offline yang sah masih bisa tersinkron.
- Jumlah trip = rencana melaut yang tidak batal. Belum ada layar untuk mengubah status rencana.

**Lainnya**
- Banner DATA DUMMY tampil di semua halaman selama masih ada data dummy.
- Akurasi jam HP penting: waktu transaksi diambil dari perangkat.
- Harga, barang, dan produk olahan di seed hanya contoh. Tahun data agregat diisi 2026 (perlu konfirmasi).
- Distrik 5 kampung selain Kokonao: "(perlu konfirmasi)".
- Excel dibaca/ditulis dengan ExcelJS.

## 8. Di luar cakupan

Tidak ada pembayaran online, prediksi/machine learning, atau klaim peningkatan pendapatan.
Semua "estimasi" adalah hitungan sederhana dan diberi label.
