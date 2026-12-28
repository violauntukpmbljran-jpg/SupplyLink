# SupplyLink Real-time Chat Server

Server backend untuk real-time chat menggunakan Node.js, Socket.io, dan MySQL.

## Prerequisites

- Node.js (v14 atau lebih tinggi)
- MySQL/MariaDB (sudah ada di XAMPP)
- XAMPP Apache server

## Setup Instructions

### 1. Install Dependencies

```bash
cd server
npm install
```

### 2. Setup Database

1. Buka phpMyAdmin di browser: `http://localhost/phpmyadmin`
2. Import file `database.sql` atau jalankan manual:
   ```sql
   source database.sql;
   ```
3. Atau copy-paste isi `database.sql` ke SQL tab di phpMyAdmin

### 3. Configure Database Connection

Edit file `server.js` dan sesuaikan database credentials jika perlu:

```javascript
const db = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',  // Sesuaikan dengan password MySQL Anda
  database: 'supplylink',
  // ...
});
```

### 4. Start Server

```bash
npm start
```

Atau untuk development dengan auto-reload:

```bash
npm run dev
```

Server akan berjalan di `http://localhost:3000`

### 5. Test Connection

Buka browser dan akses:
- `http://localhost:3000/api/online-users` - untuk test API
- `http://localhost:3000` - untuk test Socket.io connection

## API Endpoints

### Get Conversations
```
GET /api/conversations/:userId
```

### Get Messages
```
GET /api/messages/:conversationId
```

### Send Message (REST fallback)
```
POST /api/messages
Body: {
  "conversationId": "conv-1",
  "senderId": "current-user",
  "receiverId": "supplier-1",
  "content": "Hello!",
  "messageType": "text"
}
```

### Mark Message as Read
```
POST /api/messages/:messageId/read
Body: {
  "userId": "current-user"
}
```

### Get Online Users
```
GET /api/online-users
```

## Socket.io Events

### Client -> Server
- `join` - User join dengan userId
- `send_message` - Kirim pesan
- `typing` - Indikator mengetik
- `mark_read` - Tandai pesan sebagai dibaca

### Server -> Client
- `connect` - Koneksi berhasil
- `receive_message` - Terima pesan baru
- `message_sent` - Konfirmasi pesan terkirim
- `user_typing` - User sedang mengetik
- `user_online` - User online
- `user_offline` - User offline
- `online_users` - Daftar user online
- `error` - Error message

## Frontend Integration

Frontend sudah diupdate untuk menggunakan Socket.io:

1. Socket.io client di-load dari CDN di `index.html`
2. `app.js` memiliki fungsi `initSocket()` untuk koneksi
3. `sendMessage()` menggunakan Socket.io untuk real-time messaging
4. Typing indicator dan online status sudah diimplementasikan

## Troubleshooting

### Server tidak bisa connect ke database
- Pastikan MySQL server berjalan di XAMPP
- Cek credentials di `server.js`
- Pastikan database `supplylink` sudah dibuat

### Socket.io connection error
- Pastikan server Node.js berjalan di port 3000
- Cek firewall settings
- Pastikan tidak ada port conflict

### Messages tidak terkirim
- Cek browser console untuk error
- Pastikan user sudah join dengan `socket.emit('join', userId)`
- Cek apakah receiver user online

## Development

Untuk development mode dengan auto-reload:

```bash
npm run dev
```

## Production

Untuk production, gunakan PM2 atau sejenisnya:

```bash
npm install -g pm2
pm2 start server.js
pm2 save
pm2 startup
```

## License

MIT
