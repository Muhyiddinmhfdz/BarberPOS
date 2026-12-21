# Progress Barber POS

Terakhir diperbarui: 20 Desember 2026

Legenda: ✅ selesai · 🟡 sebagian / kerangka · ⬜ belum

---

## Ringkasan

| Bagian | Status |
|---|---|
| Setup project (Laravel 13, MySQL, Vite) | ✅ |
| Login & akun (username) | ✅ |
| Multi-outlet & role per outlet | ✅ |
| Hak akses & keamanan | ✅ |
| Management Outlet & User | ✅ |
| Tampilan (Inertia + React + Tailwind) | ✅ |
| Layar POS | 🟡 kerangka saja |
| Data master (Layanan, Produk, Barber, Pelanggan) | ✅ |
| Transaksi, pembayaran, struk | ⬜ |
| Mode offline + Sync | ⬜ |
| Stok, Pengeluaran, Laporan, Setting | ⬜ |
| PWA (install di HP/tablet) | ⬜ |
| Deploy ke hosting | ⬜ |

---

## ✅ Sudah dibuat

### 1. Setup project
- [x] Laravel 13 + PHP 8.4, folder `BarberPOS`
- [x] Database MySQL `barber_pos` terhubung
- [x] Vite + Tailwind CSS
- [x] Pest untuk test otomatis
- [x] Repository GitHub: https://github.com/Muhyiddinmhfdz/BarberPOS

### 2. Login & akun
- [x] Register (nama, username, email, password, konfirmasi password)
- [x] Login pakai **username** + password + Ingat saya
- [x] Pesan error jelas saat login gagal
- [x] Kunci sementara setelah 5 kali salah password
- [x] Logout (session & outlet aktif ikut dihapus)
- [x] Lupa password & reset password (via email)
- [x] Profile: ubah nama, username, email, password, hapus akun
- [x] Password selalu di-hash

### 3. Multi-outlet
- [x] Tabel `outlets` (nama, kode unik, alamat, telepon, email, status)
- [x] Tabel `outlet_user`: 1 user banyak outlet, 1 outlet banyak user
- [x] Role per outlet: owner, admin, kasir
- [x] Outlet aktif disimpan di session dan dicek ulang tiap request
- [x] Pindah outlet tanpa logout (dropdown di header)
- [x] Login 1 outlet → langsung aktif
- [x] Login banyak outlet → buka outlet terakhir, atau diminta memilih
- [x] Register → buat outlet pertama (otomatis owner) → dashboard
- [x] Halaman "Outlet Saya" dan "Pilih Outlet"

### 4. Hak akses & keamanan
- [x] Hak akses dicek di server (bukan hanya menyembunyikan menu)
- [x] Matriks akses per role:

  | Menu | Owner | Admin | Kasir |
  |---|:-:|:-:|:-:|
  | Dashboard, POS, Transaksi, Pelanggan | ✓ | ✓ | ✓ |
  | Barber, Layanan, Produk, Stok, Pengeluaran, Laporan | ✓ | ✓ | – |
  | Laporan sensitif, Setting, Management Outlet & User | ✓ | – | – |

- [x] Akses outlet lain → 403 "Akses ditolak"
- [x] `?outlet_id=` dari URL dan session yang dimanipulasi diabaikan
- [x] Pindah outlet hanya lewat POST + CSRF
- [x] Isolasi data per outlet untuk tabel bisnis nanti (trait `BelongsToOutlet`)
- [x] Akses dicabut / outlet dinonaktifkan langsung berlaku

### 5. Management (khusus owner)
- [x] Outlet: daftar, tambah, edit, aktif/nonaktifkan
- [x] User: daftar user di outlet aktif
- [x] User: tambah user + pilih outlet & role
- [x] User: edit, ganti role, nonaktifkan, hapus akses (akun tidak dihapus)
- [x] Pengaman: minimal 1 owner per outlet
- [x] Pengaman: owner tidak bisa mengubah akses dirinya sendiri
- [x] Pengaman: owner tidak bisa mengubah data akun milik bisnis lain
- [x] Pengaman: owner tunggal tidak bisa menghapus akunnya

### 6. Data master (per outlet)
- [x] Layanan: nama, harga, durasi (menit), deskripsi, aktif/nonaktif
- [x] Produk: nama, harga jual, deskripsi, aktif/nonaktif (tanpa SKU)
- [x] Barber: nama, telepon, komisi (%), aktif/nonaktif
- [x] Pelanggan: nama, telepon, email, member/umum, catatan
- [x] DataTable server-side: cari, sort per kolom, filter (status / tipe member), pilih 10/20/50/100 baris, paging — semua diproses di database, URL ikut tersimpan (bisa di-bookmark / refresh)
- [x] Kartu ringkasan di atas tabel (total, aktif, nonaktif, rata-rata harga/komisi, member, pelanggan baru bulan ini)
- [x] Tambah & edit lewat **modal** di halaman daftar (tanpa pindah halaman; cari/filter/halaman tetap), tombol "Simpan & tambah lagi", tekan "n" untuk tambah, peringatan kalau menutup form yang belum disimpan
- [x] Simpan / ubah / hapus / pulihkan / aktif-nonaktif dikirim pakai **JavaScript (fetch JSON)**; hasil tampil sebagai notifikasi, tabel dimuat ulang dari server tanpa pindah halaman
- [x] Semua aksi CRUD dibungkus **try/catch** (server & browser): error dicatat di log, user melihat pesan yang aman; koneksi putus/timeout/sesi habis diberi pesan jelas
- [x] Semua input CRUD melewati **sanitizer** sebelum validasi (buang tag HTML/script & karakter tersembunyi, rapikan spasi, "Rp 35.000" → 35000, "+62 812…" → "0812…", email huruf kecil) — juga untuk form Outlet, User, Profil
- [x] Pesan validasi Bahasa Indonesia
- [x] Saklar aktif/nonaktif langsung dari tabel, konfirmasi hapus pakai dialog, kata kunci pencarian ditandai
- [x] Tampilan HP: tabel berubah jadi kartu; tekan "/" untuk langsung ke kolom cari
- [x] Harga format Rupiah, kolom "Diperbarui" (mis. "3 hari lalu")
- [x] Hapus = soft delete: data pindah ke tab **Terhapus** dan bisa **Pulihkan**
- [x] Nama layanan/produk/barber dan nomor telepon pelanggan unik per outlet (boleh dipakai lagi setelah dihapus)
- [x] Data tiap outlet terpisah; ID milik outlet lain → 404
- [x] Kasir boleh tambah/edit pelanggan, tapi hapus/pulihkan pelanggan hanya owner & admin

### 7. Tampilan
- [x] Laravel + Inertia + React 19 + Tailwind
- [x] Desktop: sidebar kiri; HP/tablet: sidebar jadi drawer
- [x] Header: pemilih outlet aktif, nama user, Profile, Logout
- [x] Dashboard: sapaan, data akun, role, outlet aktif, tanggal akun dibuat
- [x] Halaman error 403 / 404
- [x] Pesan sukses (flash) setelah simpan / pindah outlet

### 8. Data contoh (seeder)

| Username | Password | Akses |
|---|---|---|
| superadmin | 123123123 | Owner semua outlet |
| owner | password123 | Owner Kemuning & Solo |
| admin | password123 | Admin Kemuning & Solo |
| kasir.kemuning | password123 | Kasir Kemuning |
| kasir.solo | password123 | Kasir Solo |

Tiap outlet juga diisi contoh: 8 layanan (termasuk 5 jenis potong rambut: Potong Rambut, Potong Anak, Skin Fade, Undercut, Pompadour), 4 produk, 3 barber, 2 pelanggan.

### 9. Pengujian & dokumentasi
- [x] 159 test otomatis, semua lulus
- [x] Diuji di Chrome (desktop & tampilan HP), tanpa error
- [x] Dokumentasi arsitektur: [docs/ARCHITECTURE.md](ARCHITECTURE.md)

---

## 🟡 Sebagian / kerangka

### Layar POS
- [x] Halaman POS layar penuh (React)
- [x] Indikator Online / Offline
- [x] API data awal: `GET /pos/api/bootstrap` (user, outlet aktif, role)
- [ ] Katalog layanan & produk
- [ ] Keranjang, diskon, total
- [ ] Tombol Bayar
- [ ] Tombol Sync (masih nonaktif)

### Menu modul
- [x] Menu & halaman tersedia, dilindungi hak akses
- [x] Layanan, Produk, Barber, Pelanggan sudah berisi
- [ ] Transaksi, Stok, Pengeluaran, Laporan, Setting (masih halaman "segera hadir")

### Dashboard
- [x] Kartu statistik
- [ ] Angka statistik asli (masih 0 sampai ada transaksi)

---

## ⬜ Belum dibuat

### Transaksi
- [ ] Simpan transaksi (layanan + produk)
- [ ] Pilih barber per layanan
- [ ] Diskon
- [ ] Metode bayar (tunai / QRIS / transfer / split)
- [ ] Nomor struk unik per outlet & perangkat
- [ ] Cetak struk (thermal) atau struk digital
- [ ] Void / refund dengan alasan
- [ ] Riwayat transaksi

### Mode offline
- [ ] Simpan katalog di perangkat (IndexedDB)
- [ ] Transaksi saat offline masuk antrean
- [ ] Tombol Sync + cegah transaksi dobel
- [ ] Penanganan konflik stok setelah sync

### Operasional
- [ ] Stok & pergerakan stok
- [ ] Pengeluaran
- [ ] Kas / buka-tutup kasir
- [ ] Komisi barber

### Laporan
- [ ] Penjualan harian / per periode
- [ ] Per barber, per layanan, per produk
- [ ] Laporan sensitif (laba/rugi, konsolidasi outlet) khusus owner

### Setting
- [ ] Pengaturan outlet (struk, pajak, dll.)
- [ ] Zona waktu tampilan WIB (data disimpan UTC)

### PWA & deploy
- [ ] Manifest, ikon, service worker (bisa di-install)
- [ ] Deploy ke hosting (PHP 8.3+, SSH, cron, document root ke `public/`)
- [ ] Backup database otomatis

---

## Keputusan yang perlu ditentukan sebelum modul POS

- [ ] Metode pembayaran yang dipakai
- [ ] Diskon per item atau per transaksi
- [ ] Wajib pilih barber per layanan atau tidak
- [ ] Skema komisi barber
- [ ] Pakai member / pelanggan atau tidak
- [ ] Cetak struk: printer thermal (Bluetooth/USB) atau digital
