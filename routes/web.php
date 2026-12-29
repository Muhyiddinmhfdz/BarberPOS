<?php

use App\Http\Controllers\Attendance;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Finance\CashController;
use App\Http\Controllers\Finance\CommissionController;
use App\Http\Controllers\FirstOutletController;
use App\Http\Controllers\Inventory\PurchaseController;
use App\Http\Controllers\Inventory\StockController;
use App\Http\Controllers\Management;
use App\Http\Controllers\MasterData;
use App\Http\Controllers\ModuleController;
use App\Http\Controllers\OutletSelectionController;
use App\Http\Controllers\Pos;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SettingController;
use App\Http\Controllers\SharedReceiptController;
use App\Http\Controllers\TransactionHistoryController;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect()->route(auth()->check() ? 'dashboard' : 'login'))->name('home');

// Struk digital untuk pelanggan (tanpa login); izinnya adalah kode acak di link.
Route::get('/s/{token}', SharedReceiptController::class)->name('receipts.shared')->middleware('throttle:60,1');

/*
| Authenticated, belum butuh outlet aktif.
*/
Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::prefix('outlets')->name('outlets.')->group(function () {
        Route::get('/', [OutletSelectionController::class, 'index'])->name('index');
        Route::get('/select', [OutletSelectionController::class, 'select'])->name('select');
        Route::post('/switch/{outlet}', [OutletSelectionController::class, 'switch'])->name('switch');
        Route::get('/create-first', [FirstOutletController::class, 'create'])->name('create-first');
        Route::post('/create-first', [FirstOutletController::class, 'store'])->name('store-first');
    });
});

/*
| Authenticated + outlet aktif wajib (middleware "outlet" = EnsureOutletSelected).
*/
Route::middleware(['auth', 'verified', 'outlet'])->group(function () {
    Route::get('/dashboard', DashboardController::class)->name('dashboard');

    // Data master per outlet (soft delete + pulihkan).
    $masterData = [
        'services' => [MasterData\ServiceController::class, 'service'],
        'products' => [MasterData\ProductController::class, 'product'],
        'barbers' => [MasterData\BarberController::class, 'barber'],
        'customers' => [MasterData\CustomerController::class, 'customer'],
        'bank-accounts' => [MasterData\BankAccountController::class, 'bank_account'],
        'payment-methods' => [MasterData\PaymentMethodController::class, 'payment_method'],
        'discounts' => [MasterData\DiscountController::class, 'discount'],
        'suppliers' => [MasterData\SupplierController::class, 'supplier', 'stocks'],
        'expense-categories' => [MasterData\ExpenseCategoryController::class, 'expense_category', 'expenses'],
        'expenses' => [MasterData\ExpenseController::class, 'expense', 'expenses'],
        'incomes' => [MasterData\IncomeController::class, 'income', 'expenses'],
    ];

    foreach ($masterData as $name => $definition) {
        [$controller, $param, $ability] = $definition + [2 => $name];
        Route::middleware("can:{$ability}")->group(function () use ($name, $controller, $param) {
            // Tambah/edit lewat modal di halaman daftar, jadi tidak ada halaman create/edit.
            Route::resource($name, $controller)->only(['index', 'store', 'update']);

            // Hapus & pulihkan pelanggan hanya owner/admin; modul lain cukup ability modulnya.
            Route::delete("{$name}/{{$param}}", [$controller, 'destroy'])
                ->name("{$name}.destroy")
                ->middleware($name === 'customers' ? 'can:customers.delete' : []);

            Route::patch("{$name}/{{$param}}/restore", [$controller, 'restore'])
                ->name("{$name}.restore")
                ->middleware($name === 'customers' ? 'can:customers.delete' : [])
                ->withTrashed();

            // Aktif/nonaktif cepat dari tabel (pelanggan, pengeluaran & pemasukan tidak punya status).
            if (! in_array($name, ['customers', 'expenses', 'incomes'], true)) {
                Route::patch("{$name}/{{$param}}/toggle", [$controller, 'toggle'])->name("{$name}.toggle");
            }
        });
    }

    // Riwayat kunjungan pelanggan (yang sudah dihapus tetap bisa dilihat).
    Route::get('customers/{customer}/history', [MasterData\CustomerController::class, 'history'])
        ->name('customers.history')->middleware('can:customers')->withTrashed();

    // Riwayat transaksi: semua role yang punya akses Transaksi; void khusus owner/admin.
    Route::middleware('can:transactions')->controller(TransactionHistoryController::class)->group(function () {
        Route::get('transactions', 'index')->name('transactions.index');
        Route::get('transactions/{transaction}', 'show')->name('transactions.show');
        Route::post('transactions/{transaction}/void', 'void')->name('transactions.void')->middleware('can:transactions.void');
    });

    // Stok, kartu stok & pembelian (owner/admin).
    Route::middleware('can:stocks')->group(function () {
        Route::get('stocks', [StockController::class, 'index'])->name('stocks.index');
        Route::get('stocks/movements', [StockController::class, 'movements'])->name('stocks.movements');
        Route::post('stocks/{product}/adjust', [StockController::class, 'adjust'])->name('stocks.adjust');

        Route::get('purchases', [PurchaseController::class, 'index'])->name('purchases.index');
        Route::post('purchases', [PurchaseController::class, 'store'])->name('purchases.store');
        Route::get('purchases/{purchase}', [PurchaseController::class, 'show'])->name('purchases.show');
        Route::post('purchases/{purchase}/void', [PurchaseController::class, 'void'])->name('purchases.void');
        // Pembayaran ke supplier dicatat terpisah dari input pembelian (bisa dicicil).
        Route::post('purchases/{purchase}/payments', [PurchaseController::class, 'pay'])->name('purchases.payments.store');
        Route::post('purchases/{purchase}/payments/{payment}/void', [PurchaseController::class, 'voidPayment'])->name('purchases.payments.void');
    });

    // Kas laci: semua role (kasir buka/tutup kas).
    Route::middleware('can:cash')->controller(CashController::class)->prefix('cash')->name('cash.')->group(function () {
        Route::get('/', 'index')->name('index');
        Route::post('open', 'open')->name('open');
        Route::post('movements', 'movement')->name('movements.store');
        Route::post('close', 'close')->name('close');
        Route::get('{cashSession}', 'show')->name('show');
    });

    // Komisi kapster (owner/admin): belum dibayar, bayar, riwayat & batalkan. Kapster yang sudah dihapus tetap bisa dibayar.
    Route::middleware('can:commissions')->controller(CommissionController::class)->prefix('commissions')->name('commissions.')->group(function () {
        Route::get('/', 'index')->name('index');
        Route::get('payments', 'payments')->name('payments.index');
        Route::get('payments/{payment}', 'showPayment')->name('payments.show');
        Route::post('payments/{payment}/void', 'void')->name('payments.void');
        Route::get('barbers/{barber}', 'show')->name('show')->withTrashed();
        Route::post('barbers/{barber}/pay', 'pay')->name('pay')->withTrashed();
    });

    // Absensi kapster: mode tablet (scan wajah + GPS) untuk semua role; rekap & daftar wajah owner/admin.
    Route::middleware('can:attendance')->group(function () {
        Route::get('attendance/kiosk', [Attendance\AttendanceKioskController::class, 'show'])->name('attendance.kiosk');
        Route::post('attendance/scan', [Attendance\AttendanceKioskController::class, 'scan'])->name('attendance.scan')->middleware('throttle:30,1');
    });
    Route::middleware('can:attendance.manage')->group(function () {
        Route::get('attendances', [Attendance\AttendanceController::class, 'index'])->name('attendances.index');
        Route::get('attendances/{attendance}/photo/{type}', [Attendance\AttendanceController::class, 'photo'])->name('attendances.photo')->whereIn('type', ['in', 'out']);
        Route::delete('attendances/{attendance}', [Attendance\AttendanceController::class, 'destroy'])->name('attendances.destroy');
        Route::post('barbers/{barber}/face', [Attendance\BarberFaceController::class, 'store'])->name('barbers.face.store');
        Route::delete('barbers/{barber}/face', [Attendance\BarberFaceController::class, 'destroy'])->name('barbers.face.destroy');
    });

    // Laporan (owner & admin; laba rugi & gabungan outlet khusus owner).
    Route::middleware('can:reports')->controller(ReportController::class)->prefix('reports')->name('reports.')->group(function () {
        Route::get('/', 'index')->name('index');
        Route::get('export', 'export')->name('export');
    });

    // Setting outlet aktif (owner).
    Route::middleware('can:settings')->controller(SettingController::class)->prefix('settings')->name('settings.')->group(function () {
        Route::get('/', 'edit')->name('edit');
        Route::put('/', 'update')->name('update');
        Route::post('logo', 'logo')->name('logo');
        Route::delete('logo', 'deleteLogo')->name('logo.destroy');
    });

    // Placeholder modul POS yang belum dibuat, dilindungi Gate sesuai role outlet aktif.
    foreach (collect(config('pos.modules'))->whereNull('route') as $key => $module) {
        Route::get($module['path'], $module['action'] ?? ModuleController::class)
            ->defaults('module', $key)
            ->middleware('can:'.$module['ability'])
            ->name("modules.{$key}");
    }

    // API JSON untuk layar POS (React). Auth via session cookie yang sama.
    Route::prefix('pos/api')->name('pos.api.')->middleware('can:pos')->group(function () {
        Route::get('/bootstrap', Pos\BootstrapController::class)->name('bootstrap');
        Route::get('/customers', Pos\CustomerSearchController::class)->name('customers');
        Route::post('/transactions', [Pos\TransactionController::class, 'store'])->name('transactions.store');
    });

    Route::prefix('management')->name('management.')->group(function () {
        Route::middleware('can:manage.outlets')->group(function () {
            Route::resource('outlets', Management\OutletController::class)->except(['show', 'destroy']);
            Route::patch('outlets/{outlet}/toggle', [Management\OutletController::class, 'toggle'])->name('outlets.toggle');
        });

        Route::middleware('can:manage.users')->group(function () {
            Route::resource('users', Management\UserController::class)->except(['show']);
            Route::patch('users/{user}/toggle', [Management\UserController::class, 'toggle'])->name('users.toggle');
        });
    });
});

require __DIR__.'/auth.php';
