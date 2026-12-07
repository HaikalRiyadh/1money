# Desain Fitur Savings Goals Terhubung Saldo (Unified Ledger)

**Tanggal:** 2026-12-07  
**Cakupan:** Website (`frontend/` — Next.js 16 App Router, Prisma ORM, MySQL)  
**Pendekatan Dipilih:** Pendekatan 1 — *Unified Ledger* (`SavingsGoal` + perluasan tipe transaksi di `transactions`)

---

## 1. Tujuan & Latar Belakang

Menghubungkan fitur **Savings & Goals** (seperti *Dana Darurat* dan *Dana Pendidikan Anak*) dengan **Available Balance** di dashboard web menggunakan model *Envelope / Virtual Savings Bucket*:
- Ketika pengguna menyisihkan uang dari saldo utama ke suatu pos tabungan (misal Rp10.000.000 dari saldo Rp175.000.000), uang tersebut **dikunci** dari *Saldo Bebas* (menjadi Rp165.000.000) tanpa merusak angka *Total Kas* (tetap Rp175.000.000) dan tanpa tercatat sebagai pengeluaran (*Cash Flow / Money out*).
- Setiap mutasi dana tabungan (mengunci, menarik kembali ke saldo bebas, maupun memakai dana tabungan untuk belanja nyata) tersimpan permanen di database MySQL dan tampil di tab **Activity** lengkap dengan caption yang jelas.

### Goals
1. Persistensi tabel `savings_goals` di MySQL melalui Prisma ORM (menggantikan `localStorage` goals saat ini).
2. Perluasan tabel `transactions` agar mencatat mutasi goal secara atomik melalui `prisma.$transaction`.
3. Perhitungan konsisten untuk `Total Kas`, `Total Teralokasi`, `Saldo Bebas` (*Available Balance*), serta grafik `Cash Flow` dan `Reports`.
4. Aksi mutasi langsung pada setiap kartu Goal (`+ Sisihkan`, `Tarik`, `Pakai`) dan sinkronisasi penuh saat item mutasi atau Goal dihapus.

### Non-Goals
- Tidak mengubah skema atau logika aplikasi `backend/` (Express SQLite) dan `mobile/` (Expo) pada fase ini.
- Tidak menambahkan autentikasi multi-user atau multi-rekening bank.

### Anti-Goals
- Menganggap penyisihan dana ke tabungan sebagai `EXPENSE` di grafik Cash Flow / Reports.
- Memotong *Saldo Bebas* dua kali ketika dana tabungan dibelanjakan keluar (`GOAL_SPEND`).
- Membiarkan `goal.saved` atau *Saldo Bebas* bernilai negatif akibat mutasi tanpa validasi/transaksi atomik.

---

## 2. Batasan Teknis (Constraints)
- **Database:** MySQL dengan skema Prisma di `frontend/prisma/schema.prisma`, kompatibel dengan baris `transactions` yang sudah ada.
- **Next.js 16 Turbopack:** File `"use server"` (`src/actions/*.ts`) hanya mengekspor `async function`; semua tipe TypeScript bersama diletakkan di `src/lib/validation.ts` (atau modul non-server-action).
- **UI/UX:** Tetap mempertahankan desain Glassmorphism `GlassWorkspace` (`frontend/src/components/ui/adjustable-glass-dashboard.tsx`).

---

## 3. Desain Arsitektur & Skema Database

### A. Pendekatan yang Dipertimbangkan
1. **Pendekatan 1 — Unified Ledger (Dipilih):** Menambah model `SavingsGoal` serta kolom opsional `goalId` dan 3 tipe mutasi (`GOAL_ALLOCATE`, `GOAL_RELEASE`, `GOAL_SPEND`) pada `Transaction`. Semua kronologi Activity, Export CSV, dan audit saldo berasal dari satu tabel `transactions` dengan pembaruan atomik `prisma.$transaction`.
2. **Pendekatan 2 — Dual Ledger (Ditolak):** Membuat tabel `GoalMutation` terpisah di luar `transactions`. Ditolak karena memerlukan merge manual di UI untuk tab Activity, rawan selisih saat penghapusan, dan berisiko double-counting saat `GOAL_SPEND`.

### B. Perubahan Skema Prisma (`frontend/prisma/schema.prisma`)
- **Model Baru `SavingsGoal` (`@@map("savings_goals")`):**
  - `id`: `Int @id @default(autoincrement())`
  - `name`: `String`
  - `saved`: `Float @default(0)`
  - `target`: `Float`
  - `color`: `String?`
  - `createdAt`: `DateTime @default(now())`
  - `updatedAt`: `DateTime @updatedAt`
  - `transactions`: `Transaction[]`
- **Pembaruan Model `Transaction` (`@@map("transactions")`):**
  - Tambah `goalId Int?`
  - Tambah relasi `goal SavingsGoal? @relation(fields: [goalId], references: [id], onDelete: SetNull)`
  - Tambah `@@index([goalId])`
  - Nilai `type` yang valid: `"INCOME" | "EXPENSE" | "GOAL_ALLOCATE" | "GOAL_RELEASE" | "GOAL_SPEND"`.

---

## 4. Aturan Akuntansi & Validasi

### A. Rumus Saldo & Grafik (`frontend/src/lib/workspace-adapter.ts`)
- **Total Kas (`totalCash`):**
  $$\text{Total Kas} = \sum \text{INCOME} - \sum \text{EXPENSE} - \sum \text{GOAL\_SPEND}$$
- **Total Teralokasi (`totalAllocated`):**
  $$\text{Total Teralokasi} = \sum \text{goals.saved}$$
- **Saldo Bebas (`availableBalance`, ditampilkan sebagai `Available balance`):**
  $$\text{Saldo Bebas} = \text{Total Kas} - \text{Total Teralokasi}$$
- **`balanceChange` ("dibanding bulan lalu"):**
  - Dihitung dari **arus kas nyata bulanan** (`INCOME - EXPENSE - GOAL_SPEND`) bulan ini dibanding bulan lalu, sehingga menyisihkan tabungan (`GOAL_ALLOCATE`) tidak terlihat sebagai penurunan performa bulanan.
- **Cash Flow (`Minggu`, `Bulan`, `Tahun`) & `Reports`:**
  - `Money in` = hanya `INCOME`
  - `Money out` = `EXPENSE + GOAL_SPEND`
  - `GOAL_ALLOCATE` dan `GOAL_RELEASE` **dikecualikan** dari `Money in`, `Money out`, dan `Where it goes` karena merupakan pemindahan internal antar-pos.

### B. Validasi Server-Side (`frontend/src/lib/validation.ts` & Server Actions)
Seluruh operasi perubahan dana wajib berjalan di dalam `prisma.$transaction(...)` agar pembacaan saldo & pembaruan `goal.saved` bersifat atomik:
1. **Pengeluaran Biasa (`addTransaction`):**
   - `EXPENSE` biasa **diizinkan** dicatat meskipun `amount > Saldo Bebas` (Saldo Bebas boleh bernilai negatif bila ada pengeluaran mendadak yang melebihi anggaran bebas). Batasan ketat `<= Saldo Bebas` hanya berlaku untuk penguncian dana ke tabungan (`createSavingsGoal` dengan `initialSaved > 0`, `allocateToGoal`, dan hapus `GOAL_RELEASE`).
1. **Buat Goal Baru (`createSavingsGoal`):**
   - `name` tidak kosong, `target > 0`, `initialSaved >= 0` (default `0`).
   - Jika `initialSaved > 0`, wajib memeriksa `initialSaved <= Saldo Bebas`; dalam satu transaksi database, membuat `SavingsGoal` (`saved = initialSaved`) dan mencatat `Transaction` bertipe `GOAL_ALLOCATE` dengan `category = "Tabungan"` dan deskripsi default `"Alokasi awal ke <name>"`.
2. **Sisihkan Dana (`allocateToGoal(goalId, amount, date, note?)`):**
   - `amount > 0` dan `amount <= Saldo Bebas` (menolak dengan pesan error jelas jika Saldo Bebas tidak mencukupi).
   - Menambah `goal.saved += amount` dan mencatat `Transaction` bertipe `GOAL_ALLOCATE` (`goalId`, `category = "Tabungan"`, deskripsi `"Sisihkan ke <goal.name>"` + catatan opsional).
3. **Tarik ke Saldo Bebas (`releaseFromGoal(goalId, amount, date, note?)`):**
   - `amount > 0` dan `amount <= goal.saved`.
   - Mengurangi `goal.saved -= amount` dan mencatat `Transaction` bertipe `GOAL_RELEASE` (`goalId`, `category = "Tabungan"`, deskripsi `"Tarik dari <goal.name>"` + catatan opsional).
4. **Pakai Dana Tabungan (`spendFromGoal(goalId, amount, category, date, note?)`):**
   - `amount > 0` dan `amount <= goal.saved`.
   - Mengurangi `goal.saved -= amount` dan mencatat `Transaction` bertipe `GOAL_SPEND` (`goalId`, `category` pilihan pengguna atau default `"Tabungan"`, deskripsi `"Pakai <goal.name>"` + catatan opsional). Efek bersih: `Total Kas` turun, `Total Teralokasi` turun dengan jumlah sama, sehingga `Saldo Bebas` **tidak** terpotong dua kali.
5. **Hapus Transaksi di Activity (`deleteTransaction(id)`):**
   - `INCOME`: hapus langsung (selama penghapusan tidak membuat `Saldo Bebas < 0`? Catatan: jika `Saldo Bebas` menjadi negatif setelah hapus `INCOME`, tetap izinkan atau blokir — putusan desain: izinkan penghapusan `INCOME`/`EXPENSE` seperti perilaku saat ini agar koreksi salah input tetap mudah).
   - `GOAL_ALLOCATE`: jika `goalId` masih ada, kurangi `goal.saved = Math.max(0, goal.saved - tx.amount)` lalu hapus transaksi.
   - `GOAL_RELEASE`: jika `goalId` masih ada, validasi `tx.amount <= Saldo Bebas`, lalu tambah kembali `goal.saved += tx.amount` dan hapus transaksi.
   - `GOAL_SPEND`: jika `goalId` masih ada, kembalikan `goal.saved += tx.amount` lalu hapus transaksi.
6. **Hapus Goal (`deleteSavingsGoal(goalId)`):**
   - Jika `goal.saved > 0`, dalam `prisma.$transaction`, catat `Transaction` bertipe `GOAL_RELEASE` sebesar `goal.saved` dengan `goalId = null` dan deskripsi `"Tutup target <goal.name> (dana dikembalikan ke saldo)"`, lalu hapus `SavingsGoal` (`onDelete: SetNull` menjaga riwayat lama di Activity tetap utuh).

---

## 5. Rancangan Tampilan & Integrasi UI

1. **Kartu `Available balance` (Overview):**
   - Angka utama menampilkan **Saldo Bebas (`availableBalance`)**.
   - Sub-info di bawah angka saldo menampilkan ringkasan transparan: `Total kas Rp... · Terkunci di tabungan Rp...` (ditambah `balanceChange` bila ada pembanding bulan lalu).
2. **Tab `Activity` & `Recent activity`:**
   - Seluruh 5 tipe transaksi ditampilkan dengan caption & badge status yang membedakan pergerakan kas vs pergerakan kantong tabungan:
     - `INCOME`: `+Rp...`, status `Completed`, ikon kategori.
     - `EXPENSE`: `-Rp...`, status `Completed`, ikon kategori.
     - `GOAL_ALLOCATE`: nominal ditandai `-Rp...` (warna netral/amber, bukan merah pengeluaran), badge `"Dialokasikan"`, caption `"Sisihkan ke <Nama Goal>"` (atau catatan custom).
     - `GOAL_RELEASE`: nominal ditandai `+Rp...` (warna netral/teal), badge `"Tarik ke Saldo"`, caption `"Tarik dari <Nama Goal>"`.
     - `GOAL_SPEND`: nominal ditandai `-Rp...` (warna pengeluaran), badge `"Pakai Tabungan"`, caption `"Pakai <Nama Goal>"`.
3. **Tab `Savings` & Kartu Goal:**
   - Menghapus `localStorage` untuk goals (`1money-goals-v1` & `DEFAULT_GOALS`) dan mulai bersih dari tabel `savings_goals` MySQL (`getSavingsGoals()`), sehingga tidak ada data contoh lama yang otomatis memotong Saldo Bebas.
   - Modal **Target Tabungan Baru** mendukung input optional `Dana Awal (Rp)` yang langsung mengunci dana dari Saldo Bebas saat dibuat.
   - Setiap kartu Goal memiliki tombol aksi ringkas: **Sisihkan**, **Tarik**, dan **Pakai** yang membuka modal mutasi Goal (nominal, tanggal, kategori khusus saat *Pakai*, dan catatan opsional) dengan pratinjau sisa Saldo Bebas / sisa Goal serta penanganan error server yang ditampilkan ke pengguna.

---

## 6. Cakupan Yang Diserahkan ke Implementer
- Detail styling kelas CSS/Tailwind pada modal mutasi dan badge status tab Activity selama mengikuti gaya visual `GlassWorkspace` yang sudah ada.
- Pembuatan unit test TDD untuk aturan akuntansi `workspace-adapter.ts` dan logika validasi mutasi goal di `validation.ts` sebelum implementasi.
