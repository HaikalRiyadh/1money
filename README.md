# 1Money - Aplikasi Catatan Keuangan Harian

Sistem pencatatan keuangan harian modern yang mencakup Web App (Next.js & PWA), Mobile App (React Native & Expo), serta REST API Backend (Node.js Express & SQLite).

---

## 📁 Struktur Repositori

```text
1money/
├── backend/            # Express REST API + Better-SQLite3
│   ├── database/       # Berkas database SQLite (1money.db)
│   └── src/            # Routes & controller API transaksi
├── frontend/           # Next.js 16 (App Router), Tailwind CSS v4, Prisma
│   ├── prisma/         # Schema database & migrasi
│   ├── public/         # Aset statis, ikon PWA, & manifest.json
│   └── src/            # Server Actions, UI components, & halaman
├── mobile/             # React Native (Expo SDK 54) & Expo SQLite
│   ├── assets/         # Ikon aplikasi & splash screen
│   └── src/            # Komponen, hook, database lokal, & screen
└── scripts/            # Script helper generator ikon & aset
```

---

## 🚀 Memulai & Menjalankan Proyek

### 1. Frontend (Web Dashboard & PWA)
Aplikasi web berbasis Next.js dengan server actions dan Prisma ORM.

```bash
cd frontend
npm install

# Setup database (MySQL)
npx prisma db push

# Jalankan development server
npm run dev
```
Buka [http://localhost:3000](http://localhost:3000) di browser Anda.

### 2. Mobile App (Expo / React Native)
Aplikasi mobile mandiri yang menyimpan data secara lokal menggunakan `expo-sqlite`.

```bash
cd mobile
npm install

# Jalankan Expo
npm start
# Atau langsung ke perangkat/emulator:
npm run android
npm run ios
```

### 3. Backend (REST API)
Layanan REST API Express dengan SQLite (cocok untuk integrasi jaringan lokal).

```bash
cd backend
npm install

# Jalankan server
npm run dev
```
Server akan berjalan di [http://localhost:3000](http://localhost:3000).

---

## 🛠️ Scripts Tambahan
- `node scripts/generate-icons.js` — Menghasilkan rangkaian ukuran icon PWA di `frontend/public/icons/`.
- `node scripts/generate-mobile-assets.js` — Menghasilkan aset `icon.png`, `splash.png`, dan `adaptive-icon.png` di `mobile/assets/`.
