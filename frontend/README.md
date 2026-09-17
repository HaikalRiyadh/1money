# 1Money Frontend (Web & PWA)

Aplikasi web pencatatan keuangan harian yang dibangun dengan **Next.js 16 (App Router)**, **Tailwind CSS v4**, dan **Prisma ORM**.

---

## 🌟 Fitur Utama

- **Pencatatan Cepat**: Tambah transaksi pemasukan dan pengeluaran dengan filter kategori lengkap.
- **Ringkasan Harian**: Kartu ringkasan total pemasukan, total pengeluaran, dan sisa saldo harian.
- **Dukungan PWA**: Dilengkapi `manifest.json` dan ikon multi-resolusi untuk pengalaman layaknya aplikasi native di browser ponsel maupun desktop.
- **Modern Dark Aesthetic**: Menggunakan antarmuka gelap yang elegan dengan palet warna Slate/Zinc dan aksen Emerald, Rose, serta Blue.

---

## 🚀 Panduan Menjalankan

### 1. Instalasi Dependensi
```bash
npm install
```

### 2. Konfigurasi Lingkungan
Pastikan file `.env` telah disiapkan:
```env
DATABASE_URL="mysql://root:@localhost:3306/1money"
```

Sinkronkan schema Prisma ke database MySQL:
```bash
npx prisma db push
```

### 3. Menjalankan Server Development
```bash
npm run dev
```
Buka [http://localhost:3000](http://localhost:3000) di peramban Anda.

---

## 🛠️ Skrip NPM

| Perintah | Deskripsi |
| --- | --- |
| `npm run dev` | Menjalankan server development Next.js |
| `npm run build` | Melakukan compile dan build production |
| `npm run start` | Menjalankan build production |
| `npm run lint` | Menjalankan audit linter ESLint |
