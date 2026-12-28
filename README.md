# SupplyLink - Marketplace B2B untuk UMKM

[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Deployed-brightgreen)](https://yourusername.github.io/SupplyLink/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Website marketplace B2B untuk membantu UMKM mencari bahan baku makanan dan kemasan dengan fitur rekomendasi supplier, chat real-time, dan notifikasi.

## 👥 Akun, Chat, dan Foto Produk Bersama

Frontend akun, chat, dan upload foto sudah disiapkan dengan Supabase. Jalankan [setup database](SUPABASE_SETUP.md) satu kali agar fitur online aktif. Produk supplier menunggu persetujuan admin sebelum ditampilkan.

## 🚀 Demo

🌐 **Live Demo**: [https://yourusername.github.io/SupplyLink/](https://yourusername.github.io/SupplyLink/)

## ✨ Fitur Utama

### 🏪 Marketplace B2B
- ✅ Rekomendasi supplier berdasarkan total biaya dan jarak
- ✅ Pencarian dan filter produk/supplier
- ✅ Perhitungan subtotal, ongkir, dan total estimasi
- ✅ Detail supplier dan simulasi RFQ (Request for Quotation)

### 💬 Komunikasi
- ✅ Chat real-time dengan supplier
- ✅ Notifikasi pesan baru
- ✅ Status online/offline supplier
- ✅ Emoji picker dan lampiran file

### 🔍 Pencarian & Filter
- ✅ Filter lanjutan (harga, rating, jarak, verifikasi)
- ✅ Sorting berbagai kriteria
- ✅ Pagination untuk supplier list
- ✅ Favorit/wishlist supplier

### 🎨 User Experience
- ✅ Dark mode dengan persistensi
- ✅ Desain responsif mobile & desktop
- ✅ Dapat dipasang sebagai aplikasi di browser yang mendukung PWA
- ✅ App shell dapat dibuka kembali saat offline setelah kunjungan pertama
- ✅ Loading states dan skeleton screens
- ✅ Error handling yang baik
- ✅ Export data ke CSV

## 🛠️ Teknologi

- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Styling**: Custom CSS dengan CSS Grid & Flexbox
- **Icons**: Emoji & Unicode
- **Fonts**: DM Sans & Manrope (Google Fonts)
- **Storage**: LocalStorage untuk preferensi

## 📁 Struktur Proyek

```
SupplyLink/
├── index.html          # File utama HTML
├── styles.css          # Styling lengkap
├── app.js              # Logika aplikasi
├── README.md           # Dokumentasi
├── .gitignore          # Git ignore
└── src/                # Versi React (development)
    ├── App.jsx
    ├── main.jsx
    ├── styles.css
    └── components/
        ├── ChatWindow.jsx
        ├── ChatList.jsx
        └── NotificationBell.jsx
```

## 🚀 Cara Menjalankan

Jalankan lewat server lokal agar service worker dan fitur PWA aktif. Membuka `index.html` langsung (`file://`) hanya menjalankan halaman tanpa fitur instalasi atau offline.

### Local Server
```bash
# Python
python -m http.server 8000

# Node.js
npx serve .

# PHP
php -S localhost:8000
```

### Opsi 3: XAMPP
1. Copy folder ke `C:\xampp\htdocs\`
2. Akses: `http://localhost/SupplyLink/`

## 📲 Memasang SupplyLink sebagai Aplikasi

SupplyLink dapat dipasang dari koneksi HTTPS (termasuk GitHub Pages) atau `localhost`:

- **Desktop Chrome/Edge**: pilih tombol pasang di bilah atas saat tersedia, atau gunakan opsi instalasi pada menu browser.
- **Android**: buka situs di Chrome, lalu pilih **Install app** atau **Tambahkan ke layar utama**.
- **iPhone/iPad**: buka situs di Safari, ketuk **Bagikan**, lalu pilih **Add to Home Screen**.

Setelah halaman berhasil dibuka sekali saat online, halaman dan aset inti dapat dibuka kembali saat offline. Fitur yang membutuhkan server, peta, atau internet tetap memerlukan koneksi. Data lokal browser seperti preferensi dan perubahan prototipe tidak otomatis tersinkron antarperangkat.

## 🌐 Deploy ke GitHub Pages

### Langkah 1: Buat Repository
1. Buat repository baru di GitHub
2. Jangan centang "Initialize with README"

### Langkah 2: Push ke GitHub
```bash
# Inisialisasi git
git init

# Tambahkan file
git add .

# Commit
git commit -m "Initial commit: SupplyLink marketplace"

# Tambahkan remote
git remote add origin https://github.com/USERNAME/SupplyLink.git

# Push ke branch main
git branch -M main
git push -u origin main
```

### Langkah 3: Aktifkan GitHub Pages
1. Buka repository di GitHub
2. Klik **Settings** → **Pages**
3. Di **Source**, pilih **Deploy from a branch**
4. Pilih branch **main** dan folder **/ (root)**
5. Klik **Save**

### Langkah 4: Akses Website
Setelah 1-2 menit, website akan tersedia di:
```
https://USERNAME.github.io/SupplyLink/
```

## 📱 Fitur yang Dapat Dicoba

### 🏠 Beranda
- Welcome panel dengan CTA
- Navigasi ke fitur utama

### 📋 Katalog
- Grid produk dengan kategori
- Klik untuk mencari produk

### 🏆 Rekomendasi Supplier
- Filter berdasarkan kategori & jumlah
- Sorting (harga, rating, jarak, total)
- Filter lanjutan (rentang harga, rating min, jarak max)
- Pagination
- Favorit supplier
- Export ke CSV

### 💬 Chat
- Daftar percakapan
- Chat window dengan supplier
- Emoji picker
- Status pesan (terkirim, dibaca)
- Simulasi balasan supplier

### 📦 Pesanan
- Daftar pesanan (coming soon)

### 👤 Profil
- Pengaturan lokasi
- Informasi pengguna

## 🎨 Kustomisasi

### Mengubah Warna Tema
Edit `styles.css` dan cari variabel warna:
```css
:root {
    --primary-color: #087a45;
    --secondary-color: #16864d;
    --accent-color: #22c55e;
}
```

### Menambah Supplier
Edit `app.js` dan tambahkan ke array `suppliers`:
```javascript
{
    id: 6,
    name: "Nama Supplier",
    type: "Tipe Supplier",
    rating: 4.5,
    reviews: 100,
    distance: 10,
    verified: true,
    delivery: "2-3 hari",
    product: "Nama Produk",
    category: "Bahan Baku",
    unit: "kg",
    price: 15000,
    moq: 50,
    shipping: 50000,
    image: "🌾",
    description: "Deskripsi produk"
}
```

### Mengubah Algoritma Rekomendasi
Edit fungsi `getRecommendationScore` di `app.js`:
```javascript
function getRecommendationScore(item, maxTotal, maxDistance) {
    const costScore = maxTotal ? item.total / maxTotal : 0;
    const distanceScore = maxDistance ? item.distance / maxDistance : 0;
    const ratingScore = item.rating / 5;
    
    // Sesuaikan bobot sesuai kebutuhan
    return (costScore * 0.5) + (distanceScore * 0.3) + (ratingScore * 0.2);
}
```

## 🐛 Troubleshooting

### Website tidak muncul setelah deploy
- Pastikan file `index.html` ada di root repository
- Cek Settings → Pages → Source sudah benar
- Tunggu 1-2 menit untuk deployment

### Fitur tidak berfungsi
- Buka browser console (F12) untuk cek error
- Pastikan JavaScript tidak diblokir
- Coba hard refresh (Ctrl+Shift+R)

### Dark mode tidak tersimpan
- Pastikan localStorage tidak diblokir browser
- Coba di browser lain

## 🤝 Kontribusi

Kontribusi sangat diterima! Silakan:

1. Fork repository
2. Buat branch fitur (`git checkout -b feature/AmazingFeature`)
3. Commit perubahan (`git commit -m 'Add some AmazingFeature'`)
4. Push ke branch (`git push origin feature/AmazingFeature`)
5. Buat Pull Request

## 📄 Lisensi

Proyek ini dilisensikan di bawah MIT License - lihat file [LICENSE](LICENSE) untuk detail.

## 📞 Kontak

- **Email**: support@supplylink.id
- **Website**: [SupplyLink](https://yourusername.github.io/SupplyLink/)

## 🙏 Terima Kasih

Terima kasih telah menggunakan SupplyLink! Semoga bermanfaat untuk UMKM Indonesia. 🇮🇩

---

**Dibuat dengan ❤️ untuk UMKM Indonesia**

## 🌐 Deploy ke GitHub Pages

Untuk deploy ke GitHub Pages:

1. **Buat repository baru** di GitHub (jangan centang "Initialize with README")
2. **Push kode** ke repository:
```bash
git init
git add .
git commit -m "Initial commit: SupplyLink marketplace"
git remote add origin https://github.com/USERNAME/SupplyLink.git
git branch -M main
git push -u origin main
```
3. **Aktifkan GitHub Pages**:
   - Buka repository → Settings → Pages
   - Source: Deploy from a branch
   - Branch: main, Folder: / (root)
   - Save

4. **Akses website** di: `https://USERNAME.github.io/SupplyLink/`

**Catatan**: Ganti `USERNAME` dengan username GitHub Anda.
