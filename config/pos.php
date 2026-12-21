<?php

use App\Http\Controllers\Pos\PosController;

/*
| Modul POS (masih placeholder). Dipakai untuk route & sidebar sekaligus.
| 'ability' = nilai App\Enums\Ability yang wajib dimiliki role di outlet aktif.
| 'action'  = controller khusus (opsional); default ModuleController (placeholder).
| 'route'   = modul sudah punya route sendiri di routes/web.php (bukan placeholder).
*/

return [
    // Zona waktu outlet untuk nomor struk & jam di struk (data tetap disimpan UTC).
    'timezone' => env('POS_TIMEZONE', 'Asia/Jakarta'),

    'modules' => [
        'pos' => ['label' => 'POS', 'path' => 'pos', 'ability' => 'pos', 'icon' => 'pos', 'section' => 'main', 'action' => PosController::class, 'description' => 'Layar kasir untuk transaksi layanan dan produk.'],
        'transactions' => ['label' => 'Transaksi', 'path' => 'transactions', 'ability' => 'transactions', 'icon' => 'receipt', 'section' => 'main', 'route' => 'transactions.index', 'description' => 'Riwayat transaksi outlet.'],
        'customers' => ['label' => 'Pelanggan', 'path' => 'customers', 'ability' => 'customers', 'icon' => 'users', 'section' => 'main', 'route' => 'customers.index', 'description' => 'Data pelanggan dan riwayat kunjungan.'],
        'barbers' => ['label' => 'Kapster', 'path' => 'barbers', 'ability' => 'barbers', 'icon' => 'scissors', 'section' => 'main', 'route' => 'barbers.index', 'description' => 'Data kapster dan komisi.'],
        'services' => ['label' => 'Layanan', 'path' => 'services', 'ability' => 'services', 'icon' => 'tag', 'section' => 'main', 'route' => 'services.index', 'description' => 'Daftar layanan dan harga.'],
        'products' => ['label' => 'Produk', 'path' => 'products', 'ability' => 'products', 'icon' => 'cube', 'section' => 'main', 'route' => 'products.index', 'description' => 'Produk yang dijual (pomade, shampoo, dll).'],
        'discounts' => ['label' => 'Diskon', 'path' => 'discounts', 'ability' => 'discounts', 'icon' => 'percent', 'section' => 'main', 'route' => 'discounts.index', 'description' => 'Master diskon yang dipilih kasir saat bayar.'],
        'payment-methods' => ['label' => 'Metode Bayar', 'path' => 'payment-methods', 'ability' => 'payment-methods', 'icon' => 'card', 'section' => 'main', 'route' => 'payment-methods.index', 'description' => 'Tunai, QRIS, transfer yang dipakai di POS.'],
        'bank-accounts' => ['label' => 'Rekening Bank', 'path' => 'bank-accounts', 'ability' => 'bank-accounts', 'icon' => 'bank', 'section' => 'main', 'route' => 'bank-accounts.index', 'description' => 'Rekening tujuan QRIS & transfer.'],
        'stocks' => ['label' => 'Stok', 'path' => 'stocks', 'ability' => 'stocks', 'icon' => 'layers', 'section' => 'main', 'description' => 'Pergerakan dan penyesuaian stok.'],
        'expenses' => ['label' => 'Pengeluaran', 'path' => 'expenses', 'ability' => 'expenses', 'icon' => 'wallet', 'section' => 'main', 'description' => 'Pencatatan biaya operasional.'],
        'reports' => ['label' => 'Laporan', 'path' => 'reports', 'ability' => 'reports', 'icon' => 'chart', 'section' => 'main', 'description' => 'Laporan penjualan dan kinerja.'],
        'settings' => ['label' => 'Setting', 'path' => 'settings', 'ability' => 'settings', 'icon' => 'cog', 'section' => 'system', 'description' => 'Pengaturan outlet dan aplikasi (khusus owner).'],
    ],
];
