# 1Money - Aplikasi Catatan Keuangan Harian

Sistem pencatatan keuangan harian modern yang mencakup Web App (Next.js 16 Glass Workspace), Mobile App (React Native & Expo), serta REST API Backend (Node.js Express & SQLite).

---

## 📁 Struktur Repositori

```text
1money/
├── backend/            # Express REST API + Better-SQLite3
│   ├── database/       # Berkas database SQLite (1money.db)
│   └── src/            # Server, database, routes & utils API
├── frontend/           # Next.js 16 (App Router), Tailwind CSS v4, Prisma
│   ├── prisma/         # Schema database & migrasi
│   ├── public/         # Aset statis, ikon PWA, & manifest.json
│   └── src/            # Server Actions, UI components, & halaman
└── mobile/             # React Native (Expo SDK 58) & Expo SQLite (Offline-First + Sync Backend)
    ├── assets/         # Ikon aplikasi & splash screen
    └── src/            # Komponen, hook, database lokal, API client, & screen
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
Aplikasi mobile dengan arsitektur *offline-first*: terhubung ke Backend Express (SQLite di laptop) sebagai sumber utama, dengan `expo-sqlite` lokal sebagai cache dan antrean sinkronisasi offline.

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
Server akan berjalan di [http://localhost:5000](http://localhost:5000) (termasuk Web Viewer database SQLite).
