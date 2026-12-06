# 0071_API_PortfoBalance
**Backend REST API untuk Aplikasi Manajemen Portofolio Multi-Aset dan Perencanaan Rebalancing**

Proyek Tugas Akhir Mata Kuliah Pengembangan Aplikasi Mobile (2026) — Program Studi Teknologi Informasi, Universitas Muhammadiyah Yogyakarta (UMY).

* **Nama:** Muhammad Daffa Azakki
* **NIM:** 20240140071
* **Tema:** Keuangan
* **Mobile Repository:** [0071_PortfoBalance](https://github.com/MuhammadDaffaAzakki/0071_PortfoBalance)

---

## 1. Deskripsi Singkat
`0071_API_PortfoBalance` adalah layanan Backend REST API berbasis **Node.js**, **Express**, dan **PostgreSQL** yang menangani autentikasi pengguna (JWT Access Token, Refresh Token, & RBAC), pencatatan kepemilikan aset lintas sekuritas, riwayat transaksi, serta kalkulasi *rebalancing* untuk aplikasi Android **PortfoBalance**.

## 2. Teknologi yang Digunakan
* **Runtime & Framework:** Node.js, Express.js
* **Database:** PostgreSQL (`pg` connection pool)
* **Keamanan & Autentikasi:** JSON Web Token (`jsonwebtoken`), `bcryptjs`, `crypto` (SHA-256 token hashing), Role-Based Access Control (`ADMIN` & `INVESTOR`)
* **Konfigurasi:** `dotenv`, `cors`

## 3. Cara Menjalankan Server Secara Lokal
1. Clone repositori ini:
   ```bash
   git clone https://github.com/MuhammadDaffaAzakki/0071_API_PortfoBalance.git
   ```
2. Masuk ke direktori proyek dan pasang *dependencies*:
   ```bash
   cd 0071_API_PortfoBalance
   npm install
   ```
3. Salin file `.env.example` menjadi `.env`, lalu sesuaikan konfigurasi koneksi PostgreSQL (`DB_USER`, `DB_PASSWORD`, `DB_NAME`) dan `JWT_SECRET`.
4. Buat database `portfobalance_db` di PostgreSQL dan jalankan skrip DDL pada `database/schema.sql` serta `database/migration_week4.sql`.
5. Jalankan server:
   ```bash
   node index.js
   ```
   Server akan berjalan di `http://localhost:3000`.

## 4. Daftar Endpoint Tersedia
* `GET /` — Cek status server REST API
* `POST /api/auth/register` — Registrasi akun pengguna baru (`INVESTOR` / `ADMIN`)
* `POST /api/auth/login` — Autentikasi pengguna dan penerbitan *Access Token* serta *Refresh Token*
* `POST /api/auth/refresh` — Memperbarui *Access Token* menggunakan *Refresh Token*
* `POST /api/auth/logout` — Mencabut (*revoke*) *Refresh Token* aktif saat pengguna keluar
* `GET /api/auth/me` — Mengambil data profil pengguna aktif (memerlukan header `Authorization: Bearer <token>`)
* `GET /api/wallets` — Mengambil dan mencari (`?q=&currency=`) daftar dompet sekuritas milik pengguna
* `GET /api/wallets/:id` — Mengambil detail dompet sekuritas berdasarkan ID
* `POST /api/wallets` — Menambahkan dompet sekuritas baru
* `PUT /api/wallets/:id` — Memperbarui data dan saldo kas dompet sekuritas
* `DELETE /api/wallets/:id` — Menghapus dompet sekuritas (ditolak jika sudah memiliki transaksi)

---

## 5. Progress Mingguan (Weekly Progress)

Berikut adalah linimasa pengembangan backend **PortfoBalance** berdasarkan riwayat git commit:

### 🗓️ Minggu 1 — Pertemuan 9 (25 November 2026)
* **Inisialisasi & Setup Lingkungan Backend** ( `c61b9ce` ): Inisialisasi proyek Node.js dan Express, pemasangan *dependencies* utama (`express`, `pg`, `cors`, `dotenv`, `bcryptjs`, `jsonwebtoken`), konfigurasi `.gitignore`, serta template `.env.example`.

### 🗓️ Minggu 2 — Pertemuan 10 (25 November 2026)
* **Skema Database PostgreSQL** ( `6d6d985` ): Pembuatan skrip DDL 8 tabel relasional (`users`, `asset_categories`, `master_assets`, `wallets`, `portfolio_holdings`, `transactions`, `allocation_targets`, `watchlists`) beserta data awal (*seeding*) kategori dan instrumen investasi.
* **Koneksi Database & Autentikasi JWT** ( `167dc80` ): Konfigurasi *connection pool* PostgreSQL (`config/db.js`) serta pembuatan *endpoint* `POST /api/auth/register` (dengan *hashing* `bcryptjs`) dan `POST /api/auth/login` (penerbitan token JWT).

### 🗓️ Minggu 3 — Pertemuan 11 (2 Desember 2026)
* **Middleware Autentikasi JWT & Endpoint Profil** ( `4f568bb` ): Pembuatan *middleware* `verifyToken` (`middleware/authMiddleware.js`) untuk memvalidasi *Bearer Token* pada *request* terproteksi serta penambahan *endpoint* `GET /api/auth/me` untuk mengambil profil pengguna aktif dan mendukung integrasi sesi login aplikasi Android.

### 🗓️ Minggu 4 — Pertemuan 12 (9 Desember 2026)
* **Migrasi Tabel Refresh Token & Pembaruan Wallets** ( `7e4a32b` ): Pembuatan tabel `refresh_tokens` untuk penyimpanan *hash* token penyegar serta penambahan kolom `currency` (`IDR`/`USD`), `notes`, dan `updated_at` pada tabel `wallets`.
* **Mekanisme Refresh Token & Logout** ( `a69890c` ): Pembaruan autentikasi JWT menjadi *Access Token* (15 menit) dan *Refresh Token* (7 hari) beserta penambahan *endpoint* `POST /api/auth/refresh` dan `POST /api/auth/logout`.
* **Lapisan Repository Dompet Sekuritas** ( `92622cb` ): Pembuatan `repositories/walletRepository.js` untuk kueri PostgreSQL terisolasi per pengguna, pencarian kata kunci (`ILIKE`), filter mata uang, dan pengecekan relasi transaksi.
* **Lapisan Service & Controller Wallets** ( `eb36d7e` ): Implementasi `walletService.js` dan `walletController.js` untuk validasi aturan bisnis dompet sekuritas (`REQ-16` sampai `REQ-22`).
* **Rute Endpoint CRUDS Wallets** ( `3a43201` ): Pendaftaran rute terproteksi JWT `/api/wallets` (`GET`, `POST`, `PUT`, `DELETE`) pada `routes/walletRoutes.js` dan `index.js`.