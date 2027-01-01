# Menyiapkan Supabase untuk SupplyLink

Supabase akan menyediakan akun pengguna, data produk bersama, chat realtime, dan penyimpanan foto. GitHub Pages tetap menyajikan frontend; Supabase menjadi layanan backend yang diakses frontend.

## 1. Proyek Supabase

Proyek Anda sudah dikenali dari dashboard URL, dengan Project URL `https://huytzkpodvcfyfopabjv.supabase.co`. `config.js` sudah menggunakan URL dan publishable key yang Anda berikan. Database password tidak diperlukan untuk langkah di bawah dan jangan dibagikan.

## 2. Buat database dan storage

1. Di Supabase, buka **SQL Editor → New query**.
2. Salin seluruh isi [`schema.sql`](schema.sql), jalankan, dan pastikan query selesai tanpa error.
3. Skrip membuat tabel profil, produk, percakapan, pesan, bucket privat foto produk (JPEG/PNG/WebP, maksimal 5 MB), serta Row Level Security.
4. Produk supplier selalu berstatus `pending`. Hanya produk berstatus `approved` yang dapat dilihat publik. Gambar pending hanya bisa diakses pemilik dan admin. Persetujuan produk baru akan muncul di katalog tanpa pengunjung perlu memuat ulang halaman.
5. Jika schema versi sebelumnya sudah pernah dijalankan, jalankan ulang schema terbaru ini untuk mengaktifkan pembaruan realtime katalog. Skrip dapat dijalankan ulang dengan aman.
6. Setelah perubahan kode diterbitkan, muat ulang situs live agar service worker mengambil versi terbaru.

## 3. Siapkan admin moderator

1. Daftarkan akun admin melalui Supabase Authentication.
2. Dari SQL Editor, berikan klaim admin kepada akun itu (ganti alamat email):

   ```sql
   update auth.users
   set raw_app_meta_data =
       coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'admin@example.com';
   ```

3. Setelah perubahan klaim, logout lalu login kembali agar token diperbarui. Admin dapat menyetujui produk dengan mengubah `products.status` menjadi `approved`, atau menolaknya dengan `rejected`.

## 4. Konfigurasi frontend

`config.js` sudah diisi dengan Project URL dan publishable key yang diberikan untuk proyek SupplyLink. File inilah yang dimuat oleh situs live. Nilai publishable memang ditujukan untuk frontend; **jangan pernah** memasukkan `service_role` key ke file frontend.

Fitur akun, upload, katalog bersama, dan chat akan aktif setelah schema SQL selesai dijalankan. Jangan kirim database password atau `service_role` key.

Di **Authentication → URL Configuration**, set **Site URL** ke `https://violauntukpmbljran-jpg.github.io/SupplyLink/` dan pastikan URL yang sama tercantum persis di **Redirect URLs**. Aplikasi mengarahkan tautan konfirmasi ke alamat tersebut, termasuk saat tautan dibuka dari perangkat lain. Jika URL tidak tercantum atau Site URL masih memakai alamat lain, Supabase dapat menolak tautan atau mengarahkan pengguna ke halaman yang salah. Setelah mengubah pengaturan, minta tautan baru dari tombol **Kirim ulang verifikasi**; tautan lama mungkin sudah kedaluwarsa. Jika **Confirm email** aktif, akun baru baru bisa masuk setelah tautan diverifikasi. Bila email tidak sampai, periksa folder spam dan konfigurasi SMTP pada Authentication.

## 5. Cara menggunakan fitur

- Pembeli dan supplier membuat akun dengan email dan password.
- Supplier membuka **Supplier**, melengkapi detail, lalu mengunggah foto produk.
- Produk berstatus pending sampai admin mengubah statusnya menjadi approved.
- Pembeli yang masuk dapat memulai chat dari kartu produk yang sudah disetujui; pesan disimpan dan diperbarui realtime.

