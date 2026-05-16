# TeraBox Browser

File browser untuk TeraBox menggunakan **Vite + React** (frontend) dan **Node.js + Express** (backend).

## Struktur Proyek

```
terabox-browser/
├── package.json          ← root scripts
├── client/               ← Vite + React frontend
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       ├── components/
│       │   ├── Header.jsx
│       │   ├── Breadcrumb.jsx
│       │   ├── FileBrowser.jsx
│       │   ├── FileItem.jsx
│       │   └── Toast.jsx
│       ├── hooks/
│       │   └── useTeraBox.js
│       └── utils/
│           ├── api.js
│           └── format.js
└── server/               ← Node.js + Express backend
    ├── package.json
    ├── .env.example
    └── src/
        ├── index.js
        ├── app.js
        ├── routes/
        │   ├── files.js
        │   ├── share.js
        │   └── quota.js
        ├── services/
        │   └── terabox.js
        └── middleware/
            └── errorHandler.js
```

## Setup

### 1. Install semua dependencies

```bash
npm run install:all
```

### 2. Konfigurasi environment

```bash
cp server/.env.example server/.env
```

Edit `server/.env` dan isi `TERABOX_NDUS` dengan cookie NDUS dari akun TeraBox kamu.

> **Cara mendapatkan NDUS:** Buka terabox.com → DevTools (F12) → Application → Cookies → cari `ndus`

### 3. Jalankan development server

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000

Vite akan otomatis proxy semua request `/api/*` ke Express, sehingga tidak ada CORS issue.

### 4. Build untuk production

```bash
npm run build    # build frontend ke client/dist/
npm run start    # jalankan Express server (serve static dari dist/)
```

## API Endpoints

| Method | Path | Keterangan |
|--------|------|------------|
| GET | `/api/files?dir=/` | List file di akun sendiri |
| GET | `/api/files/download?fs_id=xxx` | Dapatkan link download |
| GET | `/api/share?surl=xxx&dir=yyy` | List file dari share link |
| GET | `/api/share/info?surl=xxx` | Info share link |
| GET | `/api/share/download-zip?surl=xxx&dir=yyy` | Streaming ZIP folder dari backend |
| GET | `/api/quota` | Info kuota storage |

## Catatan Redesign

- Frontend menggunakan React Router. Halaman folder memakai path `/folder?surl=...&dir=...`, sehingga navigasi folder bisa masuk ke riwayat browser.
- Tombol Scroll to Top diposisikan di area kanan bawah konten pada layar desktop dan tetap minimal 3rem dari tepi layar pada layar kecil.
- Loading daftar file dioptimalkan dengan cache per folder, lazy thumbnail, render item tanpa animasi bertahap, serta request info share yang berjalan di background.
- Tombol Download folder sebagai ZIP ditempatkan tepat di bawah breadcrumb dengan lebar 100% dari parent. ZIP dibuat dan dikirim oleh backend melalui endpoint `/api/share/download-zip`.
