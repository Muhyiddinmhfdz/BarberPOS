# Barber POS — Arsitektur Multi-Outlet

Laravel 13 · PHP 8.4 · MySQL 9 · Inertia v3 + React 19 · Tailwind · Vite · Pest (test)

## Menjalankan

```bash
composer install && npm install && npm run build
cp .env.example .env && php artisan key:generate   # lalu isi DB_* di .env
php artisan migrate --seed
php artisan storage:link # wajib (juga saat deploy): logo outlet disimpan di storage/app/public/logos
php artisan serve        # http://127.0.0.1:8000
npm run dev              # terminal kedua saat development (hot reload React)
php artisan test         # seluruh test (SQLite in-memory, tidak menyentuh MySQL)
```

Login memakai **username** + password. Email tetap disimpan untuk reset password.
Username: huruf kecil, angka, titik, underscore (3–30), unik, tidak peka huruf besar/kecil saat login.

Akun seeder (password semua: `password123`):

| Username | Email | Akses |
|---|---|---|
| owner | owner@barberpos.local | Karanganyar (owner), Solo (owner) |
| admin | admin@barberpos.local | Karanganyar (admin), Solo (admin) |
| kasir.karanganyar | kasir.karanganyar@barberpos.local | Karanganyar (cashier) |
| kasir.solo | kasir.solo@barberpos.local | Solo (cashier) |

## Struktur data

```
users ──< outlet_user >── outlets ──< (semua tabel bisnis: outlet_id)
           role: owner|admin|cashier
           is_active
           last_selected_at
```

- `users` **tidak** punya `outlet_id` / role global. Role ada di `outlet_user.role`.
- `outlet_user.is_active = false` → akses dibekukan tanpa menghapus histori.
- `outlets.is_active = false` → outlet tidak bisa dipilih siapa pun, tapi tetap
  terlihat di Management > Outlet milik owner.

## Frontend: Laravel + Inertia + React

```
Browser ──GET /dashboard──▶ Laravel (auth, outlet, can:...) ──▶ Inertia::render('Dashboard', props)
   ▲                                                          │
   └──── halaman pertama: HTML + JSON props; berikutnya: JSON saja ◀┘
React memuat resources/js/pages/Dashboard.jsx dan merendernya dengan props tsb.
```

- Tidak ada API terpisah untuk halaman admin: controller langsung mengirim props.
- Form memakai `useForm()` Inertia; error validasi Laravel otomatis masuk ke `errors`.
- `route('nama.route')` di React disediakan Ziggy (`@routes` di `resources/views/app.blade.php`).
- Prop global (`HandleInertiaRequests::share`): `auth.user`, `outlet`, `role`, `outlets`,
  `can` (hak akses di outlet aktif), `menu`, `flash.status`.
- Layar POS (`pages/Pos/Index.jsx` → `features/pos/`) mengambil data lewat
  `GET /pos/api/bootstrap` (JSON) dan disimpan di perangkat untuk mode offline.
- Error 403/404 dirender oleh `pages/Error.jsx`.

```
resources/js/
├── app.jsx                 entry Inertia
├── layouts/                AppLayout (sidebar, pemilih outlet), GuestLayout
├── components/             ui.jsx (Input, Button, Badge...), Icon, Dropdown, Modal, Flash
├── pages/                  1 file = 1 halaman (nama = Inertia::render('...'))
└── features/pos/           logika layar kasir (API client, hooks, komponen)
```

## Alur request

```
auth → verified → outlet (EnsureOutletSelected) → can:<ability> → Controller
```

1. `EnsureOutletSelected` memanggil `CurrentOutletService::resolve()`:
   session yang valid → satu-satunya outlet → outlet terakhir dipilih → kalau
   tidak ada: `/outlets/select` (atau `/outlets/create-first` jika belum punya outlet).
2. `current_outlet_id` di session **selalu divalidasi ulang** ke daftar outlet
   yang boleh diakses. Nilai palsu/kedaluwarsa dibuang.
3. Gate `can:<ability>` dievaluasi terhadap role user di **outlet aktif**
   (`App\Enums\OutletRole::abilities()`).

## File penting

| Lokasi | Fungsi |
|---|---|
| `app/Services/CurrentOutletService.php` | Outlet aktif: get, switchTo, resolve, role, allows |
| `app/Support/helpers.php` | `currentOutlet()` |
| `app/Http/Middleware/EnsureOutletSelected.php` | Middleware alias `outlet` |
| `app/Enums/OutletRole.php`, `app/Enums/Ability.php` | Matriks role → hak akses |
| `app/Providers/AppServiceProvider.php` | Registrasi Gate per Ability |
| `app/Policies/OutletPolicy.php`, `UserPolicy.php` | Otorisasi per record |
| `app/Services/OutletService.php` | Buat outlet (DB transaction) |
| `app/Services/OutletMembershipService.php` | Assign/ubah role/cabut akses + guard "minimal 1 owner" |
| `app/Models/Concerns/BelongsToOutlet.php` | Trait isolasi data untuk model bisnis |
| `config/pos.php` | Daftar modul (route + sidebar + ability) |
| `app/Http/Middleware/HandleInertiaRequests.php` | Prop global untuk semua halaman React |
| `app/Http/Controllers/Pos/BootstrapController.php` | API JSON data awal POS |

## Data master (Layanan, Produk, Barber, Pelanggan)

- Tabel `services`, `products`, `barbers`, `customers`: semua punya `outlet_id`
  (FK `restrictOnDelete`), trait `BelongsToOutlet`, dan `SoftDeletes`.
- Harga disimpan sebagai **bilangan bulat Rupiah** (`unsignedBigInteger`), bukan float.
- Controller memakai pola bersama `app/Http/Controllers/MasterData/MasterDataController.php`
  (daftar + cari + tab Terhapus, simpan, ubah, soft delete, pulihkan). Modul baru yang
  polanya sama cukup membuat subclass + FormRequest + 2 halaman React.
- Validasi unik per outlet lewat `MasterDataRequest::uniqueInOutlet()`
  (mengabaikan data yang sudah dihapus, jadi nama boleh dipakai lagi).
- Route didaftarkan dalam loop di `routes/web.php`; restore memakai `->withTrashed()`
  sehingga binding tetap dibatasi outlet aktif (ID outlet lain → 404).
- Daftar memakai **DataTable server-side**: query string `search`, `status`, `sort`,
  `direction`, `per_page`, `page`, `trashed` diproses di `MasterDataController::index()`.
  Kolom sort di-whitelist lewat `sortable()`, `per_page` hanya 10/20/50/100, wildcard
  LIKE di-escape. Ringkasan angka dari `stats()`.
- Tambah/edit lewat modal (`FormModal.jsx`), jadi route hanya index, store, update,
  destroy, restore, toggle (tanpa create/edit). Store/update `redirect()->back()` agar
  query string tabel tetap; error validasi tampil di dalam modal.
- Frontend: `resources/js/components/datatable/{DataTable,MasterIndex,FormModal,StatCards,cells}.jsx`
  dan `resources/js/components/crud/MoneyInput.jsx`,
  halaman di `resources/js/pages/{Services,Products,Barbers,Customers}/Index.jsx` (kolom tabel + isian form).

## Input: sanitizer, try/catch, kirim via JavaScript

**Aturan default untuk SEMUA proses simpan/ubah data (fitur baru juga):** kirim lewat
JavaScript (`lib/http.js`, JSON), bersihkan input di browser (`lib/sanitize.js`) dan di
server (`Sanitizer` di FormRequest), dan bungkus dengan try/catch di kedua sisi.
Form tambah/edit memakai modal (`components/datatable/FormModal.jsx`; di luar tabel pakai
`reloadTable={false}` + `onSaved`). Contoh: tambah pelanggan dari POS
(`features/pos/components/CustomerPicker.jsx` + `features/customers/customerForm.jsx`).

- **Sanitizer** (`app/Support/Sanitizer.php`): dipanggil di `prepareForValidation()` FormRequest.
  Data master mendefinisikan `sanitizers()` per field (text, multiline, email, phone,
  integer, decimal, boolean). Urutannya: bersihkan → validasi → simpan. React juga
  meng-escape semua output, jadi teks dari database tidak bisa menjalankan script.
- **try/catch server**: data master lewat `MasterDataController::attempt()` (transaksi DB,
  balasan JSON `{message, data}`; error tak terduga → `report()` + 500 dengan pesan aman).
  Form Inertia (Outlet, User, Profil, outlet pertama) lewat trait
  `App\Http\Controllers\Concerns\HandlesFailures::rescue()` → kembali ke form dengan
  isian tetap + `flash.error`. Validasi/403/404 tidak ditangkap (diteruskan ke Laravel).
- **try/catch browser**: `resources/js/lib/http.js` (fetch + CSRF + timeout 20 dtk,
  `HttpError` dengan pesan ramah per status). Notifikasi: `components/Toast.jsx`.
  Navigasi Inertia yang gagal karena offline ditangani global di `app.jsx` (`networkError`).

## Transaksi POS

- Tabel `transactions` (outlet_id, uuid, number, kasir, pelanggan, subtotal, diskon item, diskon transaksi, total, dibayar, kembalian),
  `transaction_items` (snapshot nama/harga/barber/% komisi) dan `transaction_payments` (snapshot metode, jenis, rekening, nominal, referensi).
- `POST /pos/api/transactions` → `StoreTransactionRequest` (sanitizer, termasuk baris `items`/`payments`) → `App\Services\TransactionService`.
  Browser hanya mengirim ID (item, kapster, `discount_id` master), jumlah dan nominal bayar; harga, diskon & total dihitung ulang di server dari data outlet aktif.
- Diskon dari master `discounts` (`scope` item/transaction, `type` amount/percent). Diskon nonaktif, milik outlet lain,
  atau scope-nya tidak cocok ditolak (422 di `items.N.discount_id` / `discount_id`). ID + nama + nilai disalin ke transaksi.
  Kasir memilih diskon di modal Bayar (`features/pos/components/PaymentModal.jsx`).
- Rumus: `App\Enums\DiscountType::apply()` (bilangan bulat, persen dalam basis poin). Rumus yang sama ada di
  `resources/js/features/pos/lib/cart.js`, jadi total di layar = total tersimpan.
- Aturan bayar: kurang bayar ditolak; non-tunai tidak boleh melebihi total (kembalian hanya dari tunai); metode tidak boleh dobel.
- Nomor struk `KODEOUTLET-YYYYMMDD-0001`, tanggal menurut `config('pos.timezone')` (WIB); baris outlet dikunci saat membuat nomor.
- `uuid` dari browser + unique (outlet_id, uuid): kiriman ulang mengembalikan transaksi yang sama (200), bukan transaksi baru.
- Metode bayar & rekening: master biasa (`PaymentMethodController`, `BankAccountController`); rekening yang dipakai metode bayar tidak bisa dihapus/dinonaktifkan (409).

## Mode offline & PWA

- **Service worker** (`resources/js/sw.js`) ditulis ke `public/sw.js` oleh plugin di `vite.config.js` setiap `npm run build`.
  Isinya hanya file aplikasi dan HTML `/pos`; API dan POST tidak disentuh. Tidak aktif saat `npm run dev`.
  Butuh HTTPS (kecuali `localhost` / `127.0.0.1`).
- **Data di perangkat** (`resources/js/features/offline`, IndexedDB): data awal POS, pelanggan ringkas, antrean transaksi.
  Disiapkan otomatis setelah login (`OfflineAgent`). Halaman login menghapus semuanya kecuali transaksi yang belum terkirim.
- **Status online** (`lib/connection.js`) mengecek server lewat `/up`, bukan hanya Wi-Fi.
- **Harga tetap ditentukan server.** Setiap isi katalog yang dikirim ke perangkat disimpan di `catalog_snapshots`;
  transaksi offline hanya menyebut `catalog_version`, lalu server menghitung dengan salinan itu.
- **Transaksi offline tidak ditolak** karena stok, harga, kas atau akses kasir berubah sesudahnya (`OfflineSaleService`);
  selisihnya masuk `transactions.sync_notes` dan tampil di detail transaksi. Kas yang sudah ditutup ikut diperbarui.
- **Tidak dobel**: `uuid` dibuat sebelum bayar dan dipakai lagi saat dikirim ulang.
- **Kas dibuka offline** (`features/offline/cashOpening.js`) dikirim sebelum transaksi. Kalau kas sudah dibuka dari
  perangkat lain, sesi itu yang dipakai dan pembukaan offline dicatat di catatannya (`CashService::openOffline`).
- **Dua tab, dua outlet**: browser mengirim `X-Outlet-Id` (outlet yang tampil); `EnsureOutletSelected` menolak
  perubahan data dengan 409 jika outlet aktif sudah berganti.
- `user_id` = kasir yang melayani, `synced_by` = user yang login saat transaksi dikirim.

- **Tutup kas wajib online** (`features/cash/useCloseCashGuard.js`): terkunci saat offline atau selama perangkat ini masih punya
  transaksi / buka kas yang belum terkirim. Transaksi yang ditolak server hanya diperingatkan. Yang terlambat masuk dari
  perangkat lain tetap ditangani `CashService::recordLateSale`.

## Cetak struk (printer Bluetooth)

- `features/pos/lib/escpos.js`: data struk -> byte ESC/POS (58 mm = 32 kolom, 80 mm = 48 kolom, hanya ASCII).
- `features/pos/lib/bluetoothPrinter.js`: Web Bluetooth (printer thermal BLE). Mencari karakteristik tulis di
  beberapa service UUID printer umum, kirim per 100 byte. Butuh Chrome/Edge (Android, Windows, macOS) dan
  halaman aman (HTTPS atau localhost). iPhone/iPad belum didukung -> pakai dialog cetak browser.
- `features/pos/hooks/usePrinter.js`: status & pengaturan per perangkat di localStorage `barberpos.printer`
  (printer terpilih, lebar kertas, `autoPrint`: bluetooth | browser | off). Sambung ulang otomatis lewat
  `navigator.bluetooth.getDevices()` jika browser mendukung; jika tidak, kasir klik Hubungkan sekali per sesi.
- Struk otomatis dicetak saat `ReceiptModal` muncul setelah pembayaran berhasil.

## Struk digital (WhatsApp + link)

- `transactions.share_token` = 20 huruf/angka acak, dibuat otomatis di model `Transaction`. Link: `/s/{share_token}`.
- `SharedReceiptController` publik (tanpa login, `throttle:60,1`, `noindex`), melewati `OutletScope` karena kode acaknya
  yang menjadi izin. Data dari `Receipt::forCustomer()` (daftar putih: tanpa nomor HP, catatan, referensi bayar, alasan void).
  Tampilan `resources/views/receipt.blade.php` sengaja Blade mandiri: ringan dan tidak memasang service worker kasir di HP pelanggan.
- `features/transactions/ShareReceipt.jsx` membuka `wa.me` dengan pesan siap kirim; kasir yang menekan kirim. Transaksi
  offline baru punya link setelah terkirim ke server.

## Waktu: selalu WIB

- Database menyimpan UTC; semua tampilan, batas hari, dan laporan memakai WIB: `config('pos.timezone')` di PHP dan
  `TIMEZONE` di `resources/js/lib/format.js` di browser. Zona waktu perangkat tidak berpengaruh.
- Di React pakai `formatDateTime` / `formatTime` / `formatDayMonth` / `formatLongDate` / `wibDate` dari `lib/format.js`,
  jangan `toLocaleString` / `toLocaleDateString` langsung untuk tanggal.

## Filter tanggal: selalu datepicker

Semua filter tanggal memakai `components/DatePicker.jsx` (tanpa library, bahasa Indonesia, Senin di kiri),
bukan `<input type="date">` bawaan browser:
- `DateRangePicker` (rentang + pilihan cepat `datePresets(today)` dari `lib/date.js`). Di DataTable:
  `filterControls: [{ type: 'daterange', from: 'from', to: 'to', label: 'Tanggal', presets, max: today }]`.
- `DatePicker` (satu tanggal). Di DataTable: `{ name, label, type: 'date', max, today }`.
- `today` dikirim server (zona `pos.timezone`); popover dirender ke `<body>` agar tidak terpotong tabel.

## Riwayat transaksi & void

- `TransactionHistoryController`: `index` (DataTable server-side + statistik), `show` (JSON struk dari
  `App\Support\Receipt::from()`, dipakai juga oleh POS) dan `void`.
- Void tidak menghapus: kolom `voided_at`, `voided_by`, `void_reason` diisi dalam `DB::transaction` +
  `lockForUpdate` (void dobel -> 409). Statistik/omzet selalu `whereNull('voided_at')`.
- Aturan: ability `transactions.void` (Owner & Admin). Admin hanya transaksi hari ini (zona `pos.timezone`),
  Owner kapan saja. Aturan ada di `voidBlock()`; ubah di sana bila kebijakan berubah.
- Frontend: `pages/Transactions/Index.jsx` + `features/transactions/TransactionDetailModal.jsx`
  (cetak ulang & form void dengan alasan cepat).

## Stok, pembelian & HPP

- Semua perubahan stok lewat `App\Services\StockService::move()` di dalam `DB::transaction` dengan
  `lockForUpdate` pada produk; setiap perubahan dicatat di `stock_movements` (jumlah bertanda, stok sesudah,
  referensi polymorphic + nomor). Jenis: sale, sale_void, purchase, purchase_void, adjust_in, adjust_out, opname.
- Penjualan mengurangi stok, void transaksi mengembalikannya. Stok minus diizinkan bila setting
  `allow_negative_stock` aktif (default), bila tidak → 422 pada `items.{i}.quantity`.
- HPP (`products.cost`) = rata-rata tertimbang bergerak, diperbarui oleh pembelian & stok masuk ber-harga
  (`StockService::receive()`). HPP disalin ke `transaction_items.cost` saat terjual. Void pembelian
  mengurangi stok tetapi tidak mengubah HPP.
- Pembelian (`PurchaseService::create`): nomor `PB-{kode}-{Ymd}-001`, supplier disalin (snapshot), jatuh tempo
  opsional (`due_on`). Input pembelian TIDAK mencatat uang keluar.
- Pembayaran ke supplier dicatat terpisah di `purchase_payments` (`PurchaseService::pay` / `voidPayment`):
  boleh dicicil, tidak boleh melebihi sisa, dibayar dari rekening bank outlet (lihat FundSource).
  `purchases.paid_amount` = jumlah pembayaran aktif (dijaga dengan `lockForUpdate`); status Belum bayar /
  Sebagian / Lunas; sisa = hutang supplier (tampil di Pembelian, Supplier & Laporan Laba Rugi).
  Pembelian yang masih punya pembayaran aktif tidak bisa dibatalkan (409).
- Supplier (menu Data Master) & pembelian memakai ability `stocks`.

## Komisi kapster

- Saat transaksi disimpan, `TransactionService::allocate()` membagi diskon transaksi ke tiap baris secara
  proporsional (`net_total`) lalu menghitung `commission_amount` = % komisi kapster × dasar komisi.
  Dasar komisi = setting `commission_base`: `net` (default, setelah diskon) atau `gross`.
- Angka disalin per item, jadi perubahan % komisi tidak mengubah transaksi lama.
- **Pembayaran** (`CommissionService`, ability `commissions` = owner & admin): `commission_payments` (satu kapster, satu periode)
  + `commission_payment_items` (nilai per baris transaksi, boleh negatif). Belum dibayar per baris = komisi yang berlaku
  (0 bila di-void) − yang sudah dibayar (pembayaran batal tidak dihitung). Selisih di luar periode ikut sebagai *koreksi*
  bila barisnya pernah dibayar atau tanggalnya ada di periode yang sudah dibayar; komisi lama lain hanya diberitahukan.
  Total ≤ 0 tidak bisa dibayar dan terbawa ke pembayaran berikutnya. Jumlah dihitung ulang di server dengan lock kapster.
- Laba rugi memotong komisi saat transaksi terjadi, jadi pembayarannya **bukan** pengeluaran.
  Dari akun kas → mengurangi kas laci (`CashService::summary`: `commissions`, `commission_refunds`).

## Pengeluaran & kas laci

- Pengeluaran: master-data biasa (soft delete) + kategori.
- Master **Kas & Bank** (`bank_accounts`): `type` = `cash` (cukup nama, mis. "Kas") atau `bank` (bank, nomor, atas nama),
  plus saklar `for_sales` (boleh jadi tujuan metode bayar QRIS/transfer; hanya akun bank) dan `for_purchases`
  (muncul di pilihan "Dibayar dari"). Tiap outlet baru otomatis punya akun kas "Kas" (`OutletService`).
  Akun yang dipakai metode bayar tidak bisa diubah jadi kas atau dimatikan `for_sales`.
- Sumber dana uang keluar (pengeluaran & pembayaran supplier) = salah satu akun Kas & Bank (aktif, outlet aktif,
  `for_purchases`) lewat `App\Support\FundSource`. Disimpan `bank_account_id` + salinan `bank_label`;
  akun kas → `paid_from = cash_drawer` (ikut mengurangi kas laci di `CashService`, wajib ada sesi kas terbuka,
  kecuali data lama yang tetap pakai akun yang sama), akun bank → `paid_from = bank`. Saldo rekening bank belum dihitung.
- **Pemasukan** (`incomes`, `IncomeController`, ability `expenses`): jenis `IncomeKind` = `capital` (modal / setoran owner,
  bukan laba; di laporan laba rugi hanya catatan "Modal disetor") atau `other` (pendapatan lain, menambah laba bersih).
  Uang masuk ke akun Kas & Bank mana pun yang aktif (`FundSource::rules/resolve/banks(incoming: true)`), disimpan di
  `received_to`; akun kas → menambah kas laci (`CashService` baris `incomes`) dan wajib kas terbuka.

## Absensi kapster (scan wajah + GPS)

- Gratis, tanpa API luar: `@vladmandic/face-api` (dimuat lazy, chunk terpisah) + model di `public/models/face-api`
  (tiny face detector, landmark 68, face recognition ± 7 MB). Helper browser: `resources/js/lib/face.js`.
- Daftar wajah (menu Kapster, kolom "Wajah absen", ability `attendance.manage`): 3 sampel vektor 128 angka +
  persetujuan kapster → `barber_faces` (foto tidak disimpan). `POST/DELETE barbers/{barber}/face`.
- Mode tablet `attendance/kiosk` (ability `attendance`, termasuk kasir): pilih Masuk/Pulang → wajah → kedip mata
  (cek liveness sederhana, EAR) → kirim vektor + selfie JPEG + GPS ke `attendance/scan` (throttle 30/menit).
- `AttendanceService`: pencocokan DI SERVER (Euclidean < 0,5; ditolak bila dua kapster selisih < 0,04; hanya kapster
  aktif outlet aktif), lokasi harus ≤ radius (+ akurasi GPS maks 50 m) dari titik di Setting → Absensi
  (`attendance_lat/lng/radius` di `outlets.settings`). Satu baris `attendances` per kapster per tanggal lokal;
  pulang menutup absen masuk hari ini/kemarin (shift malam). Selfie di disk `local` (privat), dilayani
  `attendances/{id}/photo/{in|out}` khusus owner/admin.
- Kamera & GPS browser butuh HTTPS (atau localhost): server produksi wajib HTTPS.
- Kas (`CashService`): satu sesi terbuka per outlet. Kas seharusnya = modal awal + penjualan tunai bersih
  (dikurangi kembalian) − refund (void transaksi tunai yang dibayar sebelum sesi) + kas masuk − kas keluar
  (− pengeluaran / bayar supplier dari kas laci: hanya data lama). Saat tutup, ringkasan disimpan (`summary` json) + selisih.
- Nominal & akun pengeluaran/pemasukan dari kas dikunci setelah sesi kasnya ditutup (`FundSource::ensureUnlocked`); hapus/pulihkan
  di sesi berikutnya dihitung di sesi itu (`expense_refunds`, `income_refunds`).
- Setting `require_cash_session` (default ON) mewajibkan kas dibuka (modal awal diisi) sebelum transaksi POS
  (422 `cash_session`). POS menampilkan `OpenCashModal` yang tidak bisa ditutup, online maupun offline. Setelah login,
  kasir langsung diminta di Dashboard (`CashService::mustBeOpenedBy`), kecuali hari itu dia sudah menutup kas sendiri.

## Setting outlet

- `outlets.settings` (json) dengan default di `Outlet::SETTING_DEFAULTS`; baca via `$outlet->setting('key')`.
- Halaman `/settings` (owner): identitas, struk (logo, tagline, footer), aturan operasional. Logo diunggah
  ke disk `public` (`logos/`), tampil di struk browser; printer Bluetooth mencetak teks saja (tanpa logo).

## Laporan & dashboard

- `App\Services\ReportService::make($outletIds, $from, $to)`: query builder tanpa global scope agar bisa
  menggabungkan outlet → pemanggil WAJIB memastikan hak akses. Transaksi void tidak dihitung; tanggal
  dikelompokkan menurut `pos.timezone`.
- `ReportController`: tab summary / barbers / items / payments / profit (profit = `reports.sensitive`).
  `scope=all` (gabungan) hanya untuk owner yang memiliki >1 outlet aktif (id dari `ownedOutlets()`).
  Export Excel memakai openspout (`detectFormulas: false` agar teks user tidak jadi rumus); PDF lewat print browser
  (sidebar/header disembunyikan dengan `print:hidden`).
- Dashboard memakai service yang sama untuk outlet aktif; omzet & grafik hanya untuk ability `reports`.

## Matriks hak akses

| Ability | Owner | Admin | Cashier |
|---|:-:|:-:|:-:|
| pos, transactions, customers, cash (buka/tutup kas) | ✓ | ✓ | ✓ |
| customers.delete (hapus & pulihkan pelanggan) | ✓ | ✓ | – |
| transactions.void (batalkan transaksi; admin hanya hari ini) | ✓ | ✓ | – |
| barbers, services, products, discounts, bank-accounts, payment-methods, stocks (+ pembelian & supplier), expenses, reports | ✓ | ✓ | – |
| reports.sensitive, settings, manage.outlets, manage.users | ✓ | – | – |

Ubah matriks di `OutletRole::abilities()`; route, sidebar (prop `menu`) dan prop `can` di React ikut otomatis.

## Menambah tabel bisnis (contoh: transactions)

Migration:

```php
Schema::create('transactions', function (Blueprint $table) {
    $table->id();
    $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
    $table->string('number', 30);
    // ...
    $table->timestamps();

    $table->unique(['outlet_id', 'number']);           // nomor unik per outlet
    $table->index(['outlet_id', 'created_at']);        // dashboard & laporan per periode
});
```

Model:

```php
#[Fillable(['number', /* ... */])]   // JANGAN masukkan outlet_id
class Transaction extends Model
{
    use BelongsToOutlet;
}
```

Hasilnya:

- `Transaction::all()` / `::where(...)` otomatis hanya outlet aktif.
- Route model binding `{transaction}` milik outlet lain → 404.
- `outlet_id` terisi otomatis dari outlet aktif; memaksa outlet lain → `LogicException`.
- Tanpa outlet aktif (queue/console) query mengembalikan kosong (fail-closed).
  Gunakan `Transaction::forOutlet($outlet)` secara eksplisit setelah otorisasi.
- Validasi `exists`/`unique` di Form Request **harus** dibatasi outlet, misalnya
  `Rule::exists('customers', 'id')->where('outlet_id', currentOutlet()->id)`.

Index yang disarankan nanti:

| Tabel | Index |
|---|---|
| transactions | `(outlet_id, created_at)`, `(outlet_id, status, created_at)`, unique `(outlet_id, number)` |
| transaction_items | `transaction_id`, `(outlet_id, product_id)` |
| customers | `(outlet_id, phone)`, `(outlet_id, name)` |
| barbers, services, products | `(outlet_id, is_active)` |
| stocks / stock_movements | `(outlet_id, product_id, created_at)` |
| expenses | `(outlet_id, date)` |
| cash_registers | `(outlet_id, opened_at)` |

## Soft delete — kapan dipakai

| Tabel | Soft delete? | Alasan |
|---|---|---|
| outlets | **Ya** (sudah) | Direferensikan transaksi & laporan historis. Kode outlet tetap unik walau di-trash. |
| products, services, barbers, customers | **Ya** (sudah) | Master data yang dirujuk transaksi lama; struk/laporan lama harus tetap bisa menampilkan namanya. |
| users | Tidak (untuk sekarang) | Staf yang keluar cukup dicabut/dinonaktifkan aksesnya di `outlet_user`. Soft delete user membuat email tidak bisa dipakai ulang dan menambah kompleksitas login. FK transaksi → user pakai `nullOnDelete()`. |
| outlet_user | Tidak | Pakai `is_active`. |
| transactions | Tidak | Data keuangan tidak dihapus; pakai status `void`/`refund` dengan alasan + user. |
| stock_movements, expenses, cash_registers | Tidak | Koreksi lewat entri pembalik (reversal), bukan penghapusan, agar audit trail utuh. |

## Keamanan yang sudah diterapkan

- Password di-hash (cast `hashed`), CSRF di semua form (switch outlet = POST).
- Validasi via Form Request; mass assignment dibatasi `#[Fillable]`.
- Eloquent/query builder saja (tanpa raw input) → aman dari SQL injection.
- Otorisasi di backend (Gate + Policy + middleware), menu hanya disembunyikan sebagai UX.
- `outlet_id` dari query string/form tidak pernah dipercaya.
- Owner hanya mengelola outlet miliknya; identitas user yang juga bekerja di
  bisnis lain dikunci (mencegah pengambilalihan akun).
- Setiap outlet wajib punya minimal 1 owner aktif; owner tunggal tidak bisa menghapus akunnya.
