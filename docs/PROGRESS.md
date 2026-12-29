# Progress Barber POS

Terakhir diperbarui: 29 Desember 2026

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
| Layar POS (katalog, keranjang, diskon, bayar split, struk) | ✅ |
| Data master (Layanan, Produk, Kapster, Pelanggan, Diskon, Metode Bayar, Rekening Bank) | ✅ |
| Simpan transaksi & struk | ✅ |
| Riwayat transaksi & void | ✅ |
| Komisi, Stok, Pembelian, Pengeluaran, Kas, Laporan, Setting, Absensi | ✅ |
| Mode offline + Sync | ✅ |
| PWA (install di HP/tablet) | ✅ |
| Refund per item (lihat [BELUM.md](BELUM.md)) | ⬜ |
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
  | Kapster, Layanan, Produk, Stok, Pengeluaran, Laporan | ✓ | ✓ | – |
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
- [x] Kapster: nama, telepon, komisi (%), aktif/nonaktif (di aplikasi disebut "Kapster"; tabel database tetap `barbers`)
- [x] Pelanggan: nama, telepon, email, member/umum, catatan
- [x] Riwayat kunjungan pelanggan (klik baris): jumlah kunjungan, total belanja, terakhir datang, daftar transaksi + struk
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
- [x] Nama layanan/produk/kapster dan nomor telepon pelanggan unik per outlet (boleh dipakai lagi setelah dihapus)
- [x] Data tiap outlet terpisah; ID milik outlet lain → 404
- [x] Kasir boleh tambah/edit pelanggan, tapi hapus/pulihkan pelanggan hanya owner & admin
- [x] **Rekening Bank**: nama bank, nomor rekening (spasi/strip dibuang otomatis), atas nama; tidak bisa dihapus/dinonaktifkan selama masih dipakai metode bayar
- [x] **Metode Bayar**: nama + jenis (**Tunai / QRIS / Transfer**) + rekening bank. Transfer wajib pilih rekening, QRIS opsional, tunai tanpa rekening. Filter per jenis.
- [x] Menu Metode Bayar & Rekening Bank hanya owner & admin
- [x] **Kas & Bank** (pengganti Rekening Bank): jenis akun Kas / Rekening bank, saklar "Untuk penjualan" & "Untuk pembelian & pengeluaran", akun Kas otomatis per outlet; bayar dari Kas memotong kas laci dan butuh kas terbuka; metode bayar QRIS/transfer hanya memakai rekening bertanda penjualan

### 6b. Layar POS & transaksi
- [x] Katalog layanan & produk aktif: tab Semua/Layanan/Produk, cari (tekan "/", Enter = tambah hasil pertama), badge jumlah di keranjang
- [x] Keranjang: ubah jumlah, hapus, kosongkan; tersimpan di perangkat (tidak hilang saat refresh)
- [x] Pilih kapster (opsional) lewat modal (kartu kapster, cari jika banyak) **di modal Bayar**, berlaku untuk semua layanan (produk tanpa kapster); hanya muncul jika ada layanan
- [x] Pelanggan (opsional) dipilih **di modal Bayar**: cari nama / nomor HP
- [x] Keranjang hanya berisi item & jumlah; pelanggan, kapster, diskon dan pembayaran diisi di modal Bayar
- [x] Tambah pelanggan baru dari POS lewat modal (tombol + / dari hasil cari, nama atau nomor HP terisi otomatis), langsung terpilih di keranjang
- [x] Master **Diskon** (nama, Rp atau %, berlaku per item / per transaksi, aktif/nonaktif); kasir tidak bisa mengetik diskon bebas
- [x] Diskon dipilih di **modal Bayar**: modal menampilkan daftar layanan & produk yang dipesan, tiap item bisa diberi diskon item, plus satu diskon transaksi, dipilih lewat modal (kartu diskon + besar potongannya); nominal bayar ikut menyesuaikan
- [x] Nama & nilai diskon disalin ke transaksi (struk lama tidak berubah walau master diskon diedit/dihapus)
- [x] Tombol **Bayar** (atau F2): satu metode atau **split** (maks. 5, mis. QRIS + tunai), tombol uang cepat (uang pas, 50rb, 100rb…), kembalian otomatis, no. referensi untuk QRIS/transfer, catatan
- [x] Aturan bayar: tidak boleh kurang; kembalian hanya dari tunai (QRIS/transfer tidak boleh melebihi total)
- [x] **Transaksi disimpan ke database**: harga, nama, kapster (+ % komisi saat itu) dan metode bayar disalin ke transaksi, jadi struk lama tidak berubah walau data master diedit
- [x] Server menghitung ulang semua harga & total (harga dari browser diabaikan); item/kapster/metode bayar milik outlet lain atau nonaktif ditolak
- [x] Nomor struk unik per outlet per hari: `KRA001-20261221-0001`
- [x] Cegah transaksi dobel (tombol ditekan 2x / koneksi putus lalu kirim ulang) dengan UUID transaksi
- [x] Struk di layar + **Cetak** (printer thermal 58/80 mm atau PDF lewat dialog print browser)
- [x] **Printer Bluetooth** (thermal BLE 58/80 mm) lewat tombol Printer di bar atas: hubungkan, cetak tes, lebar kertas
- [x] **Cetak otomatis setelah bayar** (pilihan per perangkat: Bluetooth / dialog cetak browser / tidak otomatis), tombol cetak ulang di struk
- [ ] Uji dengan printer Bluetooth fisik (sejauh ini diuji dengan printer tiruan di Chrome)
- [x] Tombol "Muat ulang" katalog; item yang dinonaktifkan otomatis keluar dari keranjang
- [x] Tampilan HP / tablet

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
| owner | password123 | Owner Karanganyar & Solo |
| admin | password123 | Admin Karanganyar & Solo |
| kasir.karanganyar | password123 | Kasir Karanganyar |
| kasir.solo | password123 | Kasir Solo |

Tiap outlet juga diisi contoh: 2 rekening bank (BCA, Mandiri), 4 metode bayar (Tunai, QRIS, Transfer BCA, Transfer Mandiri), 8 layanan (termasuk 5 jenis potong rambut: Potong Rambut, Potong Anak, Skin Fade, Undercut, Pompadour), 4 produk, 3 kapster, 2 pelanggan.

### 9. Pengujian & dokumentasi
- [x] 328 test otomatis, semua lulus
- [x] Diuji di Chrome (desktop & tampilan HP), tanpa error
- [x] Dokumentasi arsitektur: [docs/ARCHITECTURE.md](ARCHITECTURE.md)

---

## 🟡 Sebagian / kerangka

### Layar POS
- [x] Halaman POS layar penuh (React)
- [x] Indikator Online / Offline
- [x] API data awal: `GET /pos/api/bootstrap` (user, outlet aktif, role, katalog)
- [x] Katalog layanan & produk
- [x] Keranjang, diskon, total
- [x] Tombol Bayar
- [x] Bayar tetap bisa saat offline, daftar transaksi offline + kirim ulang

### Menu modul
- [x] Menu & halaman tersedia, dilindungi hak akses
- [x] Layanan, Produk, Kapster, Pelanggan sudah berisi
- [x] Transaksi, Kas, Stok, Pembelian, Pengeluaran, Laporan, Setting sudah berisi

### Dashboard
- [x] Kartu statistik
- [x] Angka asli: omzet & transaksi hari ini vs kemarin, pelanggan, status kas, grafik 7/30 hari, kapster tersibuk, transaksi terakhir, stok menipis (omzet hanya untuk owner/admin)

---

## ⬜ Belum dibuat

### Transaksi
- [x] Simpan transaksi (layanan + produk)
- [x] Pilih kapster per layanan
- [x] Diskon
- [x] Metode bayar (tunai / QRIS / transfer / split)
- [x] Nomor struk unik per outlet (transaksi offline: unik per perangkat, `KRA001-20261228-K7QX-0001`)
- [x] Cetak struk (printer Bluetooth otomatis / dialog print browser)
- [x] Struk digital: tombol **Kirim struk WhatsApp** (setelah bayar & di Detail transaksi) langsung membuka chat WhatsApp nomor pelanggan dengan pesan + link struk (atau ketik nomor lain / salin link); halaman struk pelanggan tanpa login
- [x] **Riwayat transaksi** (menu Transaksi): tabel server-side, cari nomor struk / pelanggan, tab Semua / Selesai / Batal, filter tanggal dengan **datepicker rentang** + pilihan cepat (Hari ini, Kemarin, 7/30 hari terakhir, Bulan ini, Bulan lalu), kapster, metode bayar, kasir
- [x] Ringkasan di atas tabel: jumlah transaksi, omzet, rata-rata, jumlah batal (ikut filter)
- [x] Detail transaksi (modal struk) + **cetak ulang** (Bluetooth / browser, ditandai "CETAK ULANG")
- [x] **Void (pembatalan)** dengan alasan wajib: hanya Owner & Admin; Admin hanya transaksi hari ini, Owner kapan saja. Transaksi tidak dihapus, ditandai Batal (waktu, oleh siapa, alasan) dan tidak dihitung di omzet
- [ ] Refund sebagian (per item)

### Mode offline
- [x] Katalog & pelanggan disimpan di perangkat (IndexedDB), POS bisa dibuka tanpa internet
- [x] Transaksi saat offline masuk antrean, struk tetap tercetak, pelanggan baru bisa ditambah
- [x] Sync otomatis saat online + tombol kirim manual, tidak dobel walau balasan server hilang
- [x] Harga sesuai saat dijual; stok minus, harga berubah, dan kas yang sudah ditutup dicatat di detail transaksi
- [x] Buka kas saat offline (dikirim sebelum transaksi, memakai jam aslinya)
- [x] Wajib isi modal awal: kasir diminta setelah login, di POS, dan divalidasi server saat pembayaran (bisa dimatikan di Setting)
- [x] Tutup kas **wajib online** (keputusan): terkunci saat offline atau saat perangkat masih punya transaksi yang belum terkirim

### Operasional
- [x] Stok produk: berkurang otomatis saat terjual, kembali saat void, stok masuk / keluar / opname, kartu stok, peringatan stok menipis (min. stok)
- [x] Pembelian dari supplier (stok masuk + HPP rata-rata), void pembelian, master supplier
- [x] Pembayaran pembelian terpisah: bisa dicicil, jatuh tempo, status Belum bayar / Sebagian / Lunas, hutang supplier, batalkan pembayaran
- [x] Pengeluaran + kategori, dibayar dari akun Kas & Bank (kas laci atau rekening)
- [x] Absensi kapster: scan wajah di tablet outlet (gratis, face-api di browser) + kedip mata + kunci lokasi GPS + selfie bukti; daftar wajah di menu Kapster; rekap di menu Absensi; titik lokasi di Setting
- [ ] Absensi: jadwal shift & keterlambatan
- [x] Pemasukan: Modal / setoran owner (bukan laba) & Pendapatan lain (masuk laba bersih), masuk ke akun Kas & Bank; ke Kas menambah kas laci
- [ ] Saldo & mutasi per rekening bank
- [x] Kas laci: buka (modal awal), kas masuk/keluar, tutup dengan hitung fisik & selisih, riwayat sesi
- [x] Komisi kapster disimpan per item transaksi (dasar net/gross bisa diatur)
- [x] Pembayaran komisi (menu Komisi, owner/admin): belum dibayar per kapster dengan rentang tanggal bebas, rincian per nota (bisa buka struknya), bayar dari Kas & Bank (dari Kas memotong kas laci), riwayat, batalkan dengan alasan; void / transaksi offline terlambat otomatis dikoreksi di pembayaran berikutnya

### Laporan
- [x] Penjualan harian / per periode (datepicker rentang + pilihan cepat), grafik per hari
- [x] Per kapster (+ komisi), per layanan & produk (terlaris, HPP, laba kotor), per metode bayar
- [x] Laba rugi & gabungan semua outlet milik owner (khusus owner)
- [x] Export Excel (.xlsx) & cetak / simpan PDF

### Setting
- [x] Pengaturan outlet: identitas, logo, tagline & footer struk, wajib buka kas, izinkan stok minus, dasar komisi
- [ ] Pajak / service charge
- [x] Semua jam tampil WIB di seluruh sistem, apa pun zona waktu perangkatnya (data disimpan UTC)

### PWA & deploy
- [x] Manifest, ikon, service worker (bisa di-install), pemberitahuan versi baru
- [x] Tampilan HP (portrait) & tablet (portrait dan landscape)
- [ ] Deploy ke hosting (PHP 8.3+, SSH, cron, document root ke `public/`)
- [ ] Backup database otomatis

---

## Keputusan yang perlu ditentukan sebelum modul POS

- [x] Metode pembayaran: master Metode Bayar (Tunai / QRIS / Transfer) + Rekening Bank, bisa split
- [x] Diskon: dari master diskon, dipilih di modal Bayar, per item **dan** per transaksi (Rp atau %)
- [x] Kapster: opsional, satu pilihan per transaksi (di bawah pelanggan) untuk semua layanan
- [x] Skema komisi kapster: % per kapster, dari harga setelah diskon (bisa diganti ke harga kotor di Setting)
- [ ] Pakai member / pelanggan atau tidak
- [x] Cetak struk: printer thermal Bluetooth (otomatis setelah bayar) atau dialog print browser (USB/PDF)
- [x] Struk digital: WhatsApp berisi link struk (dikirim manual oleh kasir, tanpa API berbayar)
