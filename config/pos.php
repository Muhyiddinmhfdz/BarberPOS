<?php

use App\Http\Controllers\Pos\PosController;

/*
| Modul POS (masih placeholder). Dipakai untuk route & sidebar sekaligus.
| 'ability' = nilai App\Enums\Ability yang wajib dimiliki role di outlet aktif.
| 'action'  = controller khusus (opsional); default ModuleController (placeholder).
| 'route'   = modul sudah punya route sendiri di routes/web.php (bukan placeholder).
*/

return [
    // Seluruh sistem memakai WIB: nomor struk, batas hari, laporan, dan semua jam di layar (data tetap disimpan UTC).
    // Pasangannya di browser: TIMEZONE di resources/js/lib/format.js.
    'timezone' => 'Asia/Jakarta',

    'modules' => [
        // section: main (Kasir) | master (Data Master) | finance (Stok & Keuangan) | system
        // sidebar => false: punya route & hak akses, tapi dibuka dari halaman lain (bukan menu).
        // also_active: pola route lain yang ikut menandai menu ini aktif.
        'pos' => ['label' => 'POS', 'path' => 'pos', 'ability' => 'pos', 'icon' => 'pos', 'section' => 'main', 'action' => PosController::class, 'description' => 'Layar kasir untuk transaksi layanan dan produk.'],
        'transactions' => ['label' => 'Transaksi', 'path' => 'transactions', 'ability' => 'transactions', 'icon' => 'receipt', 'section' => 'main', 'route' => 'transactions.index', 'description' => 'Riwayat transaksi outlet.'],
        'cash' => ['label' => 'Kas', 'path' => 'cash', 'ability' => 'cash', 'icon' => 'cash', 'section' => 'main', 'route' => 'cash.index', 'description' => 'Buka & tutup kas laci, kas masuk/keluar.'],
        'attendances' => ['label' => 'Absensi', 'path' => 'attendances', 'ability' => 'attendance.manage', 'icon' => 'clock', 'section' => 'main', 'route' => 'attendances.index', 'description' => 'Rekap absen masuk & pulang kapster.'],
        'attendance-kiosk' => ['label' => 'Absen Kapster', 'path' => 'attendance/kiosk', 'ability' => 'attendance', 'icon' => 'face', 'section' => 'main', 'route' => 'attendance.kiosk', 'description' => 'Mode tablet: kapster absen dengan scan wajah.'],
        'customers' => ['label' => 'Pelanggan', 'path' => 'customers', 'ability' => 'customers', 'icon' => 'users', 'section' => 'main', 'route' => 'customers.index', 'description' => 'Data pelanggan dan riwayat kunjungan.'],
        'barbers' => ['label' => 'Kapster', 'path' => 'barbers', 'ability' => 'barbers', 'icon' => 'scissors', 'section' => 'master', 'route' => 'barbers.index', 'description' => 'Data kapster dan komisi.'],
        'services' => ['label' => 'Layanan', 'path' => 'services', 'ability' => 'services', 'icon' => 'tag', 'section' => 'master', 'route' => 'services.index', 'description' => 'Daftar layanan dan harga.'],
        'products' => ['label' => 'Produk', 'path' => 'products', 'ability' => 'products', 'icon' => 'cube', 'section' => 'master', 'route' => 'products.index', 'description' => 'Produk yang dijual (pomade, shampoo, dll).'],
        'suppliers' => ['label' => 'Supplier', 'path' => 'suppliers', 'ability' => 'stocks', 'icon' => 'truck', 'section' => 'master', 'route' => 'suppliers.index', 'description' => 'Daftar pemasok produk.'],
        'discounts' => ['label' => 'Diskon', 'path' => 'discounts', 'ability' => 'discounts', 'icon' => 'percent', 'section' => 'master', 'route' => 'discounts.index', 'description' => 'Master diskon yang dipilih kasir saat bayar.'],
        'payment-methods' => ['label' => 'Metode Bayar', 'path' => 'payment-methods', 'ability' => 'payment-methods', 'icon' => 'card', 'section' => 'master', 'route' => 'payment-methods.index', 'description' => 'Tunai, QRIS, transfer yang dipakai di POS.'],
        'bank-accounts' => ['label' => 'Kas & Bank', 'path' => 'bank-accounts', 'ability' => 'bank-accounts', 'icon' => 'bank', 'section' => 'master', 'route' => 'bank-accounts.index', 'description' => 'Akun kas & rekening untuk penjualan dan pembelian.'],
        'stocks' => ['label' => 'Stok', 'path' => 'stocks', 'ability' => 'stocks', 'icon' => 'layers', 'section' => 'finance', 'route' => 'stocks.index', 'description' => 'Stok produk, penyesuaian & kartu stok.'],
        'purchases' => ['label' => 'Pembelian', 'path' => 'purchases', 'ability' => 'stocks', 'icon' => 'cart', 'section' => 'finance', 'route' => 'purchases.index', 'description' => 'Pembelian produk dari supplier (stok masuk).'],
        'incomes' => ['label' => 'Pemasukan', 'path' => 'incomes', 'ability' => 'expenses', 'icon' => 'arrow-down', 'section' => 'finance', 'route' => 'incomes.index', 'description' => 'Modal / setoran owner dan pendapatan di luar penjualan.'],
        'expenses' => ['label' => 'Pengeluaran', 'path' => 'expenses', 'ability' => 'expenses', 'icon' => 'wallet', 'section' => 'finance', 'route' => 'expenses.index', 'also_active' => ['expense-categories.*'], 'description' => 'Pencatatan biaya operasional.'],
        'expense-categories' => ['label' => 'Kategori Pengeluaran', 'path' => 'expense-categories', 'ability' => 'expenses', 'icon' => 'tag', 'section' => 'finance', 'route' => 'expense-categories.index', 'sidebar' => false, 'description' => 'Kategori biaya operasional.'],
        'commissions' => ['label' => 'Komisi', 'path' => 'commissions', 'ability' => 'commissions', 'icon' => 'scissors', 'section' => 'finance', 'route' => 'commissions.index', 'description' => 'Komisi kapster yang belum dibayar, pembayaran & riwayatnya.'],
        'reports' => ['label' => 'Laporan', 'path' => 'reports', 'ability' => 'reports', 'icon' => 'chart', 'section' => 'finance', 'route' => 'reports.index', 'description' => 'Laporan penjualan, kapster & komisi, laba rugi.'],
        'settings' => ['label' => 'Setting', 'path' => 'settings', 'ability' => 'settings', 'icon' => 'cog', 'section' => 'system', 'route' => 'settings.edit', 'description' => 'Pengaturan outlet, struk & aturan operasional (khusus owner).'],
    ],
];
