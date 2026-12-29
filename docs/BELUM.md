# Yang Belum Dikerjakan

Per 29 Desember 2026. Yang sudah jadi ada di [PROGRESS.md](PROGRESS.md).

Fitur inti sudah lengkap: POS, kas, stok, pembelian, laporan, komisi, absensi, multi-cabang, dan mode offline.

## Urutan pengerjaan yang disarankan

1. Deploy, backup, dan uji perangkat
2. Sisanya setelah outlet mulai memakai aplikasi

## 1. Wajib sebelum dipakai di outlet

- [ ] Deploy ke hosting: PHP 8.3+, SSH, cron, document root ke `public/`. **HTTPS wajib**, tanpa itu mode offline dan install di HP tidak jalan
- [ ] Backup database otomatis
- [ ] Uji di HP/tablet fisik (baru diuji di Chrome), setelah deploy karena butuh HTTPS
- [ ] Uji membuka aplikasi dari awal tanpa internet di perangkat tersebut
- [ ] Uji link struk WhatsApp dari HP pelanggan (link baru bisa dibuka setelah deploy)
- [ ] Uji dengan printer Bluetooth fisik (baru diuji dengan printer tiruan di Chrome)

## 2. Fitur berikutnya

- [ ] Refund per item (sekarang hanya bisa void satu transaksi penuh)
- [ ] Saldo dan mutasi per rekening bank (uang masuk/keluar sudah tercatat, saldonya belum)
- [ ] Absensi: jadwal shift dan keterlambatan

## 3. Opsional

- [ ] Pajak / service charge, hanya jika outlet memungutnya
- [ ] Booking / antrean pelanggan

## 4. Perlu diputuskan

- [ ] Member dipakai atau tidak? Tandanya sudah ada, tetapi belum memberi keuntungan (harga khusus, diskon, atau poin)
- [ ] Pajak / service charge perlu atau tidak?
- [ ] Booking / antrean perlu atau tidak?
