# Panduan Deploy SupplyLink ke GitHub Pages

## 📋 Persiapan

### 1. Pastikan Anda memiliki:
- ✅ Akun GitHub (gratis di [github.com](https://github.com))
- ✅ Git terinstall di komputer
- ✅ File SupplyLink sudah siap

### 2. Cek Git terinstall:
```bash
git --version
```

Jika belum ada, download di [git-scm.com](https://git-scm.com)

## 🚀 Langkah Deploy

### Langkah 1: Buat Repository di GitHub

1. Buka [github.com](https://github.com) dan login
2. Klik tombol **"New"** (hijau) di pojok kanan atas
3. Isi form:
   - **Repository name**: `SupplyLink` (atau nama lain)
   - **Description**: `Marketplace B2B untuk UMKM`
   - **Public** (pilih Public agar GitHub Pages gratis)
   - ❌ **Jangan** centang "Initialize this repository with a README"
4. Klik **"Create repository"**

### Langkah 2: Inisialisasi Git di Folder Proyek

Buka terminal/command prompt dan jalankan:

```bash
# Masuk ke folder proyek
cd C:\xampp\htdocs\SupplyLink

# Inisialisasi git
git init

# Cek status
git status
```

### Langkah 3: Tambahkan File ke Git

```bash
# Tambahkan semua file
git add .

# Atau tambahkan file spesifik
git add index.html
git add styles.css
git add app.js
git add README.md
git add .gitignore
git add LICENSE
```

### Langkah 4: Commit Perubahan

```bash
# Commit dengan pesan
git commit -m "Initial commit: SupplyLink marketplace B2B"
```

### Langkah 5: Hubungkan ke GitHub

```bash
# Tambahkan remote repository
git remote add origin https://github.com/USERNAME/SupplyLink.git

# Ganti USERNAME dengan username GitHub Anda
# Contoh: git remote add origin https://github.com/johndoe/SupplyLink.git
```

### Langkah 6: Push ke GitHub

```bash
# Rename branch ke main (jika perlu)
git branch -M main

# Push ke GitHub
git push -u origin main
```

**Catatan**: Jika diminta login, gunakan username dan Personal Access Token (bukan password).

### Langkah 7: Aktifkan GitHub Pages

1. Buka repository di GitHub
2. Klik tab **"Settings"**
3. Di sidebar kiri, klik **"Pages"**
4. Di bagian **"Build and deployment"**:
   - **Source**: Pilih **"Deploy from a branch"**
   - **Branch**: Pilih **"main"**
   - **Folder**: Pilih **"/ (root)"**
5. Klik **"Save"**

### Langkah 8: Tunggu Deployment

- GitHub akan menampilkan pesan "Your site is live at..."
- Tunggu 1-2 menit untuk deployment selesai
- Refresh halaman untuk melihat status

### Langkah 9: Akses Website

Website Anda akan tersedia di:
```
https://USERNAME.github.io/SupplyLink/
```

Contoh:
- Jika username GitHub: `johndoe`
- Repository: `SupplyLink`
- URL: `https://johndoe.github.io/SupplyLink/`

## 🔧 Update Website

Setelah website live, untuk update:

```bash
# Edit file yang diperlukan
# Contoh: edit app.js atau styles.css

# Tambahkan perubahan
git add .

# Commit
git commit -m "Update: Tambah fitur baru"

# Push ke GitHub
git push
```

GitHub Pages akan otomatis update dalam 1-2 menit.

## 🎨 Custom Domain (Opsional)

Jika Anda memiliki domain sendiri:

### 1. Beli Domain
- Namecheap, GoDaddy, Cloudflare, dll

### 2. Tambahkan File CNAME
```bash
# Buat file CNAME di root folder
echo "www.yourdomain.com" > CNAME
```

### 3. Commit dan Push
```bash
git add CNAME
git commit -m "Add custom domain"
git push
```

### 4. Konfigurasi DNS di Registrar
Tambahkan record:
- **A Record**: `@` → `185.199.108.153`
- **A Record**: `@` → `185.199.109.153`
- **A Record**: `@` → `185.199.110.153`
- **A Record**: `@` → `185.199.111.153`
- **CNAME Record**: `www` → `USERNAME.github.io`

### 5. Aktifkan di GitHub
- Settings → Pages → Custom domain
- Masukkan domain Anda
- Save

## 🐛 Troubleshooting

### Website tidak muncul

**Masalah**: 404 error atau halaman kosong

**Solusi**:
1. Pastikan `index.html` ada di root repository
2. Cek Settings → Pages → Source sudah benar
3. Tunggu 5-10 menit (kadang lambat)
4. Coba hard refresh browser (Ctrl+Shift+R)

### Git push gagal

**Masalah**: Authentication failed

**Solusi**:
1. Gunakan Personal Access Token, bukan password
2. Buat token di: GitHub → Settings → Developer settings → Personal access tokens
3. Pilih scope: `repo`
4. Gunakan token sebagai password saat push

### File tidak ter-upload

**Masalah**: Beberapa file tidak muncul di GitHub

**Solusi**:
1. Cek `.gitignore` - mungkin file di-ignore
2. Cek ukuran file (GitHub limit 100MB per file)
3. Coba `git add -f filename` untuk force add

### CSS/JS tidak berfungsi

**Masalah**: Styling atau interaksi tidak jalan

**Solusi**:
1. Buka browser console (F12) untuk cek error
2. Pastikan path file benar (case-sensitive)
3. Coba hard refresh (Ctrl+Shift+R)
4. Cek network tab untuk file yang gagal load

## 📊 Monitoring

### Cek Status Deployment
1. Buka repository di GitHub
2. Klik tab **"Actions"**
3. Lihat workflow "pages build and deployment"
4. Klik untuk lihat detail

### Cek Analytics (Opsional)
- Google Analytics
- GitHub Insights
- Plausible Analytics

## 🔒 Keamanan

### Jangan commit file sensitif:
- ❌ `.env` files
- ❌ API keys
- ❌ Passwords
- ❌ Private data

### Gunakan `.gitignore`:
File `.gitignore` sudah disiapkan untuk mengabaikan file sensitif.

## 📱 Mobile Testing

Setelah deploy, test di mobile:
1. Buka URL di browser mobile
2. Test responsive design
3. Test fitur chat
4. Test dark mode

## 🎯 Next Steps

Setelah website live:

1. **Share URL** ke teman dan keluarga
2. **Kumpulkan feedback** dari pengguna
3. **Update konten** secara berkala
4. **Monitor performance** dengan tools seperti:
   - Google PageSpeed Insights
   - GTmetrix
   - WebPageTest

## 📞 Butuh Bantuan?

Jika mengalami masalah:

1. Cek dokumentasi GitHub Pages: [docs.github.com/pages](https://docs.github.com/pages)
2. Cek Stack Overflow dengan tag `github-pages`
3. Buat issue di repository GitHub

## 🎉 Selamat!

Website SupplyLink Anda sekarang live di internet! 🎊

URL: `https://USERNAME.github.io/SupplyLink/`

Semoga bermanfaat untuk UMKM Indonesia! 🇮🇩
