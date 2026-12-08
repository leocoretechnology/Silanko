# Panduan Deploy SILANKO

## Gambaran

| Bagian | Berjalan di | Keadaan |
|---|---|---|
| Database, Auth, Storage, Edge Functions | Supabase cloud | Sudah terpasang |
| Aplikasi web (hasil `npm run build`) | Server / hosting Anda | **Ini yang di-deploy**: https://silanko.leocore.id/ |

Aplikasi web hanya berkas statis (HTML, JS, CSS). Server **tidak perlu** Node.js, PHP, atau database.

Syarat server:

- **HTTPS wajib.** Tanpa HTTPS, mode offline, instal ke HP, dan kamera (scan QR) tidak jalan.
- Aplikasi dipasang di **akar domain atau subdomain** (`https://silanko.domainanda.id`), bukan subfolder
  (`domainanda.id/silanko`).

## 1. Wajib dikerjakan sebelum alamatnya dibagikan

1. **Matikan pendaftaran publik.** Dashboard Supabase → Authentication → Sign In / Providers →
   matikan **Allow new users to sign up** → simpan.
2. **Ganti akun contoh.** Password dan PIN contoh tertulis di `README.md`.
   - Akun sendiri tidak bisa direset dari aplikasi. Login sebagai `admin@silanko.test`, buat super admin
     baru (email Anda, password kuat), login dengan akun baru, lalu **Nonaktifkan** `admin@silanko.test`.
   - Dari akun super admin baru, **Reset password / Reset PIN** atau **Nonaktifkan** semua akun contoh lain.
   - Pastikan login akun baru berhasil **sebelum** menonaktifkan akun lama.
3. **Jangan pernah mengunggah berkas `.env`** ke server, dan jangan memakai kunci `secret` / `service_role`
   di aplikasi web.

## 2. Build di komputer

Butuh Node.js 20 atau lebih baru. Periksa isi `.env`:

```
VITE_SUPABASE_URL=https://<ref-project>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable atau anon key>
```

Nilai ini ditanam saat build. Kalau diubah, **build ulang** dan unggah lagi.

```powershell
npm install
npm test
npm run build
```

Hasilnya ada di folder `dist`. Peringatan "chunks are larger than 500 kB" bisa diabaikan.

Coba dulu di komputer sendiri dengan `npm run preview`.

## 3. Unggah ke server

Pilih **satu** sesuai jenis server.

### Pilihan A: Hosting cPanel / Apache

1. Buat zip dari **isi** folder `dist` (jalankan di PowerShell, di folder proyek):

   ```powershell
   & "$env:SystemRoot\System32\tar.exe" -a -c -f silanko.zip -C dist .
   ```

2. cPanel → buat subdomain (atau pakai domain utama) dan catat *document root*-nya.
3. File Manager → unggah `silanko.zip` ke document root → **Extract**. `index.html` harus berada langsung
   di document root, bukan di dalam folder `dist`.
4. Di folder yang sama, buat berkas `.htaccess` (aktifkan "Show Hidden Files" agar terlihat):

   ```apache
   Options -Indexes

   <IfModule mod_rewrite.c>
     RewriteEngine On
     RewriteCond %{HTTPS} off
     RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

     # Semua alamat halaman diarahkan ke index.html
     RewriteCond %{REQUEST_FILENAME} -f [OR]
     RewriteCond %{REQUEST_FILENAME} -d
     RewriteRule ^ - [L]
     RewriteRule ^ /index.html [L]
   </IfModule>

   <IfModule mod_headers.c>
     <FilesMatch "^(index\.html|sw\.js|sw-sinkron\.js|manifest\.json)$">
       Header set Cache-Control "no-cache"
     </FilesMatch>
   </IfModule>
   ```

5. Aktifkan SSL (cPanel → SSL/TLS Status → **Run AutoSSL**, atau menu Let's Encrypt).

### Pilihan B: VPS Ubuntu dengan Nginx

Arahkan dulu DNS (record A) domain ke IP server. Di server:

```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx
sudo mkdir -p /var/www/silanko
sudo chown $USER /var/www/silanko
```

Di komputer Anda (folder proyek):

```powershell
scp -r dist/* user@IP_SERVER:/var/www/silanko/
```

Di server, buat `/etc/nginx/sites-available/silanko`:

```nginx
server {
    listen 80;
    server_name silanko.domainanda.id;
    root /var/www/silanko;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache";
    }

    location /assets/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
}
```

Aktifkan dan pasang SSL:

```bash
sudo ln -s /etc/nginx/sites-available/silanko /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d silanko.domainanda.id --redirect
```

### Pilihan C: Vercel atau Netlify

Tanpa mengurus server. Folder proyek perlu dijadikan repositori Git (mis. di GitHub, **privat**) lalu diimpor.

| | Vercel | Netlify |
|---|---|---|
| Build command | preset Vite | `npm run build` |
| Folder hasil | `dist` | `dist` |
| Environment variables | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | sama |

Rewrite halaman sudah disiapkan (`vercel.json`, `public/_redirects`) dan HTTPS otomatis.

## 4. Batasi Edge Functions ke domain Anda

Setelah domain aktif, jalankan di komputer (folder proyek):

```powershell
npx supabase secrets set ALLOWED_ORIGIN=https://silanko.domainanda.id
```

- Tulis persis seperti di browser: pakai `https://`, **tanpa** `/` di akhir, perhatikan `www`.
- Hanya satu alamat yang diizinkan. Sesudahnya, login PIN dan kelola akun **dari `localhost` akan gagal**.
  Untuk kembali mengizinkan semua: `npx supabase secrets unset ALLOWED_ORIGIN`.

## 5. Periksa setelah deploy

> **Cetak kartu nelayan hanya setelah domain aktif.** Alamat aplikasi tertanam di QR; kartu yang dicetak
> dari `localhost` atau domain lama tidak bisa dibuka.

- [ ] Halaman depan terbuka lewat `https://`.
- [ ] Refresh di `/masuk` tidak menghasilkan 404.
- [ ] Login email (super admin) berhasil.
- [ ] Login Username + PIN (petugas) berhasil.
- [ ] Super admin bisa membuat satu akun baru.
- [ ] Cetak satu kartu nelayan, pindai dengan kamera HP (harus masuk ke halaman nelayan), lalu pindai dari menu petugas.
- [ ] Di HP Android (Chrome): menu → **Install aplikasi / Tambahkan ke layar utama**.
- [ ] Login petugas, tunggu "Data master diperbarui", aktifkan mode pesawat, tutup lalu buka lagi aplikasinya,
      catat transaksi, matikan mode pesawat, dan pastikan Riwayat menjadi "Tersinkron" tanpa dobel.

Belum pernah diuji di server asli, jadi coba juga: simpan form di menu admin/dinas/SPBU, override, impor Excel,
ekspor laporan, unggah foto, dan scan QR.

## 6. Memperbarui aplikasi

1. Kalau ada berkas migrasi baru di `supabase/migrations`:

   ```powershell
   npx supabase db push --remote --dry-run
   npx supabase db push --remote
   ```

   Jangan mengubah migrasi lama yang sudah dijalankan. Jangan memakai `--include-seed` lagi.
2. Kalau Edge Function berubah:

   ```powershell
   npx supabase functions deploy login-pin --no-verify-jwt --use-api
   npx supabase functions deploy kelola-user --no-verify-jwt --use-api
   npx supabase functions deploy masuk-kartu --no-verify-jwt --use-api
   ```

3. `npm test`, `npm run build`, lalu unggah isi `dist` seperti langkah 3. Simpan zip versi sebelumnya untuk
   berjaga-jaga bila perlu dikembalikan.

HP pengguna memperbarui aplikasi sendiri saat online (mungkin perlu ditutup lalu dibuka lagi).

> **Jangan pindah domain selama masih ada transaksi "menunggu sinkron" di HP petugas.** Antrean offline
> tersimpan per alamat, jadi tidak terbawa ke domain baru.

## 7. Sebelum dipakai dengan data nelayan asli

- **Data dummy:** super admin → Data dummy → **Hapus semua data dummy**. Harga, barang, dan produk olahan
  contoh tidak ikut terhapus; sesuaikan di menu SPBU → Master. Akun `nly-0001` kehilangan tautan nelayannya,
  jadi nonaktifkan.
- **Cadangan:** periksa paket Supabase Anda. Paket gratis umumnya tidak menyediakan cadangan otomatis dan
  project bisa dijeda bila lama tidak dipakai.
- **Rahasia di Vault:** jangan ubah atau hapus `nik_salt` dan `pin_pepper`.
- **Asumsi spesifikasi:** konfirmasi tabel di `README.md` bagian 7, terutama batas kapal di bawah 2 GT.
- **Dependensi:** jalankan `npm audit` dan tinjau temuannya.

## Kalau ada masalah

| Gejala | Kemungkinan sebab |
|---|---|
| Layar putih | Dipasang di subfolder, atau `index.html` tidak di document root |
| 404 saat refresh | `.htaccess` / `try_files` belum ada |
| "Supabase belum dikonfigurasi" | `.env` kosong saat build; isi lalu build ulang |
| Login PIN gagal, login email bisa | `ALLOWED_ORIGIN` tidak sama persis dengan alamat aplikasi |
| Tidak muncul tombol instal | Belum HTTPS |
| Tampilan masih versi lama | Tutup semua tab/aplikasi lalu buka lagi; periksa header `no-cache` |
| Pengalihan berulang (cPanel di belakang proxy) | Hapus tiga baris pengalihan HTTPS di `.htaccess`, paksa HTTPS dari panel |
