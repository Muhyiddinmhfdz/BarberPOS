<?php

use App\Enums\OutletRole;
use App\Models\Barber;
use App\Models\CashSession;
use App\Models\CatalogSnapshot;
use App\Models\Customer;
use App\Models\Discount;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Service;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->travelTo(now()->setDate(2026, 12, 28)->setTime(3, 0)); // 10.00 WIB

    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner, OutletRole::Owner, ['code' => 'KRA001']);
    $this->other = outletWith($this->owner, OutletRole::Owner, ['code' => 'SLO001']);
    $this->cashier = User::factory()->create(['name' => 'Sari']);
    $this->outlet->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);

    $in = ['outlet_id' => $this->outlet->id];
    $this->haircut = Service::factory()->create([...$in, 'name' => 'Skin Fade', 'price' => 45000]);
    $this->pomade = Product::factory()->create([...$in, 'name' => 'Pomade', 'price' => 85000]);
    $this->pomade->forceFill(['stock' => 5])->save();
    $this->barber = Barber::factory()->create([...$in, 'name' => 'Andi', 'commission_percent' => 40]);
    $this->cash = PaymentMethod::factory()->create([...$in, 'name' => 'Tunai']);

    // Perangkat mengambil katalog saat masih online, lalu koneksi putus.
    $this->catalogVersion = actingInOutlet($this->cashier, $this->outlet)
        ->getJson(route('pos.api.bootstrap'))->assertOk()->json('catalog_version');

    $this->offlineSale = fn (array $overrides = [], array $offline = []) => [
        'uuid' => (string) Str::uuid(),
        'items' => [
            ['type' => 'service', 'id' => $this->haircut->id, 'quantity' => 1, 'barber_id' => $this->barber->id],
            ['type' => 'product', 'id' => $this->pomade->id, 'quantity' => 1],
        ],
        'payments' => [['payment_method_id' => $this->cash->id, 'amount' => 150000]],
        'offline' => [
            'number' => 'KRA001-20261228-K7QX-0001',
            'sold_at' => now()->addHour()->toIso8601String(),
            'catalog_version' => $this->catalogVersion,
            'cashier_id' => $this->cashier->id,
            'outlet_id' => $this->outlet->id,
            ...$offline,
        ],
        ...$overrides,
    ];
    $this->offlineOpening = fn () => [
        'opening_cash' => 100000,
        'offline' => [
            'uuid' => (string) Str::uuid(),
            'opened_at' => now()->toIso8601String(),
            'cashier_id' => $this->cashier->id,
            'outlet_id' => $this->outlet->id,
        ],
    ];
    $this->sync = fn (array $payload, ?User $user = null) => actingInOutlet($user ?? $this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), $payload);
});

test('an offline sale keeps the printed number and the time it happened', function () {
    $payload = ($this->offlineSale)();
    $this->travel(5)->hours();

    ($this->sync)($payload)
        ->assertCreated()
        ->assertJsonPath('data.number', 'KRA001-20261228-K7QX-0001')
        ->assertJsonPath('data.paid_at_local', '28/12/2026 11:00')
        ->assertJsonPath('data.total', 130000)
        ->assertJsonPath('data.sync_notes', []);

    $transaction = Transaction::sole();
    expect($transaction->synced_at->equalTo(now()->startOfSecond()))->toBeTrue()
        ->and($this->pomade->refresh()->stock)->toBe(4);
});

test('sending the same offline sale twice stores it once', function () {
    $payload = ($this->offlineSale)();
    $this->travel(2)->hours();

    ($this->sync)($payload)->assertCreated();
    ($this->sync)($payload)->assertOk();

    expect(Transaction::count())->toBe(1)->and($this->pomade->refresh()->stock)->toBe(4);
});

test('a sale saved online whose response was lost keeps the number on the customer receipt', function () {
    $payload = ($this->offlineSale)();
    $number = ($this->sync)(collect($payload)->except('offline')->all())->assertCreated()->json('data.number');

    ($this->sync)($payload)->assertOk()
        ->assertJsonPath('data.number', $number)
        ->assertJsonPath('data.offline_number', 'KRA001-20261228-K7QX-0001');

    expect(Transaction::count())->toBe(1);
});

test('totals use the catalog the device had, even after prices change or items are removed', function () {
    $discount = Discount::factory()->percent(10)->forTransaction()->create(['outlet_id' => $this->outlet->id, 'name' => 'Promo']);
    $version = $this->getJson(route('pos.api.bootstrap'))->json('catalog_version');
    $payload = ($this->offlineSale)(['discount_id' => $discount->id], ['catalog_version' => $version]);

    $this->haircut->update(['price' => 60000]);
    $this->pomade->delete();
    $this->barber->update(['commission_percent' => 10, 'is_active' => false]);
    $discount->update(['value' => 50]);
    $this->cash->update(['is_active' => false]);
    $this->travel(2)->hours();

    $response = ($this->sync)($payload)
        ->assertCreated()
        ->assertJsonPath('data.subtotal', 130000)
        ->assertJsonPath('data.total', 117000)
        ->assertJsonPath('data.change_amount', 33000);

    expect($response->json('data.sync_notes'))->toBe([
        'Harga Skin Fade saat dijual Rp 45.000, sekarang Rp 60.000.',
        'Pomade sudah tidak dijual saat transaksi dikirim.',
    ])->and(Transaction::sole()->items[0]->commission_amount)->toBe(16200); // 40% x 40.500
});

test('an unknown catalog or one from another outlet is rejected', function (Closure $version) {
    $payload = ($this->offlineSale)([], ['catalog_version' => $version->call($this)]);

    ($this->sync)($payload)->assertUnprocessable()->assertJsonValidationErrors('offline.catalog_version');
    expect(Transaction::count())->toBe(0);
})->with([
    'unknown' => [fn () => str_repeat('a', 64)],
    'other outlet' => [fn () => actingInOutlet($this->owner, $this->other)->getJson(route('pos.api.bootstrap'))->json('catalog_version')],
]);

test('a sale made in another outlet is not stored in the active outlet', function () {
    ($this->sync)(($this->offlineSale)([], ['outlet_id' => $this->other->id]))
        ->assertUnprocessable()->assertJsonValidationErrors('offline.outlet_id');

    expect(Transaction::count())->toBe(0);
});

test('stock that ran out in the meantime goes negative and is reported', function () {
    $this->outlet->forceFill(['settings' => ['allow_negative_stock' => false]])->save();
    $payload = ($this->offlineSale)();
    $this->pomade->forceFill(['stock' => 0])->save();
    $this->travel(2)->hours();

    ($this->sync)($payload)->assertCreated()
        ->assertJsonPath('data.sync_notes.0', 'Stok Pomade menjadi -1. Cek fisik lalu sesuaikan di menu Stok.');

    expect($this->pomade->refresh()->stock)->toBe(-1);
});

test('the serving cashier is recorded when a colleague syncs', function () {
    $payload = ($this->offlineSale)();
    $this->travel(2)->hours();

    ($this->sync)($payload, $this->owner)->assertCreated()
        ->assertJsonPath('data.cashier', 'Sari')
        ->assertJsonPath('data.synced_by', $this->owner->name);
});

test('a cashier from outside the outlet cannot be named', function () {
    $stranger = User::factory()->create();
    $payload = ($this->offlineSale)([], ['cashier_id' => $stranger->id]);

    ($this->sync)($payload)->assertCreated()->assertJsonPath('data.cashier', 'Sari');
    expect(Transaction::sole()->sync_notes[0])->toContain('dicatat atas nama Sari');
});

test('a wrong device clock cannot date a sale in the future or before its catalog', function (string $soldAt, string $expected) {
    ($this->sync)(($this->offlineSale)([], ['sold_at' => $soldAt]))->assertCreated()
        ->assertJsonPath('data.paid_at_local', $expected)
        ->assertJsonPath('data.sync_notes.0', 'Jam perangkat kasir tidak tepat, waktu transaksi disesuaikan.');
})->with([
    'future' => ['2027-05-01T00:00:00Z', '28/12/2026 10:00'],
    'past' => ['2020-01-01T00:00:00Z', '28/12/2026 10:00'],
]);

test('a sale from an already closed cash session updates that session', function () {
    $this->outlet->forceFill(['settings' => ['require_cash_session' => true]])->save();
    $this->postJson(route('cash.open'), ['opening_cash' => 100000])->assertSuccessful();
    $payload = ($this->offlineSale)();

    // Laci berisi modal 100.000 + 130.000 dari penjualan yang belum terkirim.
    $this->travel(2)->hours();
    $this->postJson(route('cash.close'), ['counted_cash' => 230000])->assertSuccessful();
    expect(CashSession::sole()->difference)->toBe(130000);

    ($this->sync)($payload)->assertCreated();

    $session = CashSession::sole();
    expect($session->difference)->toBe(0)
        ->and($session->expected_cash)->toBe(230000)
        ->and($session->summary['cash_sales'])->toBe(130000)
        ->and(Transaction::sole()->sync_notes[0])->toContain('selisihnya diperbarui');
});

test('a sale during an open cash session is counted once', function () {
    $this->postJson(route('cash.open'), ['opening_cash' => 100000])->assertSuccessful();
    $payload = ($this->offlineSale)();
    $this->travel(2)->hours();
    ($this->sync)($payload)->assertCreated();
    $this->travel(1)->minutes();
    $this->postJson(route('cash.close'), ['counted_cash' => 230000])->assertSuccessful();

    expect(CashSession::sole()->difference)->toBe(0);
});

test('a customer added offline is created once and shared by later sales', function () {
    $customer = ['uuid' => (string) Str::uuid(), 'name' => 'Budi <b>S</b>', 'phone' => '+62 812-3456-7890', 'email' => 'salah', 'is_member' => true];

    ($this->sync)(($this->offlineSale)(['new_customer' => $customer]))->assertCreated()->assertJsonPath('data.customer', 'Budi S');
    ($this->sync)(($this->offlineSale)(['new_customer' => $customer], ['number' => 'KRA001-20261228-K7QX-0002']))->assertCreated();

    $saved = Customer::sole();
    expect($saved->phone)->toBe('081234567890')
        ->and($saved->email)->toBeNull()
        ->and(Transaction::pluck('customer_id')->all())->toBe([$saved->id, $saved->id]);
});

test('a customer added offline is matched to an existing phone number', function () {
    $existing = Customer::factory()->create(['outlet_id' => $this->outlet->id, 'phone' => '081234567890']);

    ($this->sync)(($this->offlineSale)(['new_customer' => ['uuid' => (string) Str::uuid(), 'name' => 'Budi', 'phone' => '081234567890']]))->assertCreated();

    expect(Transaction::sole()->customer_id)->toBe($existing->id)->and(Customer::count())->toBe(1);
});

test('a customer deleted before the sync does not block the sale', function () {
    $customer = Customer::factory()->create(['outlet_id' => $this->outlet->id]);
    $payload = ($this->offlineSale)(['customer_id' => $customer->id]);
    $customer->delete();

    ($this->sync)($payload)->assertCreated()->assertJsonPath('data.customer', $customer->name);
    ($this->sync)(collect(($this->offlineSale)(['customer_id' => $customer->id]))->except('offline')->all())->assertUnprocessable();
});

test('online numbering is not disturbed by offline numbers', function () {
    $online = fn () => ($this->sync)(collect(($this->offlineSale)())->except('offline')->all())->assertCreated()->json('data.number');

    expect($online())->toBe('KRA001-20261228-0001');
    ($this->sync)(($this->offlineSale)())->assertCreated();
    expect($online())->toBe('KRA001-20261228-0002');
});

test('a printed number already used by another sale does not lose the sale', function () {
    ($this->sync)(($this->offlineSale)())->assertCreated();

    ($this->sync)(($this->offlineSale)())->assertCreated()
        ->assertJsonPath('data.number', 'KRA001-20261228-0001')
        ->assertJsonPath('data.offline_number', 'KRA001-20261228-K7QX-0001');
});

test('the catalog version changes with prices but not with stock', function () {
    $this->pomade->forceFill(['stock' => 99])->save();
    expect($this->getJson(route('pos.api.bootstrap'))->json('catalog_version'))->toBe($this->catalogVersion);

    $this->pomade->update(['price' => 90000]);
    expect($this->getJson(route('pos.api.bootstrap'))->json('catalog_version'))->not->toBe($this->catalogVersion)
        ->and(CatalogSnapshot::count())->toBe(2);
});

test('the commission percentage is not sent to the device', function () {
    $this->getJson(route('pos.api.bootstrap'))->assertJsonPath('catalog.barbers', [['id' => $this->barber->id, 'name' => 'Andi']]);
});

test('the customer list for offline search only holds the active outlet', function () {
    Customer::factory()->count(12)->create(['outlet_id' => $this->outlet->id]);

    actingInOutlet($this->owner, $this->other)->getJson(route('pos.api.customers', ['all' => 1]))->assertJsonCount(0, 'data');
    actingInOutlet($this->cashier, $this->outlet)->getJson(route('pos.api.customers', ['all' => 1]))->assertOk()->assertJsonCount(12, 'data');
});

test('transaction history finds and marks offline sales', function () {
    ($this->sync)(($this->offlineSale)())->assertCreated();

    actingInOutlet($this->cashier, $this->outlet)->get(route('transactions.index', ['search' => 'K7QX']))
        ->assertInertia(fn ($page) => $page->has('items.data', 1)->where('items.data.0.offline', true));
});

test('a resent sale whose cart changed is refused instead of losing the change', function (array $change) {
    $payload = ($this->offlineSale)();
    $online = collect($payload)->except('offline')->all();
    $number = ($this->sync)($online)->assertCreated()->json('data.number');

    ($this->sync)([...$online, ...$change])->assertUnprocessable()
        ->assertJsonPath('errors.uuid.0', fn (string $message) => str_contains($message, $number));

    expect(Transaction::sole()->total)->toBe(130000);
})->with([
    'item berkurang' => fn () => ['items' => [['type' => 'service', 'id' => $this->haircut->id, 'quantity' => 1, 'barber_id' => $this->barber->id]]],
    'uang berbeda' => fn () => ['payments' => [['payment_method_id' => $this->cash->id, 'amount' => 200000]]],
]);

test('cash opened offline starts at its real time and includes the offline sales', function () {
    $this->outlet->forceFill(['settings' => ['require_cash_session' => true]])->save();
    $opening = ($this->offlineOpening)();
    $payload = ($this->offlineSale)();
    $this->travel(3)->hours();

    $this->postJson(route('cash.open'), $opening)->assertOk();
    $this->postJson(route('cash.open'), $opening)->assertOk(); // balasan pertama hilang
    ($this->sync)($payload)->assertCreated();

    $session = CashSession::sole();
    expect($session->opened_at->toDateTimeString())->toBe('2026-12-28 03:00:00')
        ->and($session->opened_by)->toBe($this->cashier->id)
        ->and(Transaction::sole()->sync_notes)->toBeNull();
    $this->postJson(route('cash.close'), ['counted_cash' => 230000])->assertOk()->assertJsonPath('data.difference', 0);
});

test('cash opened offline joins a session already opened elsewhere', function () {
    $opening = ($this->offlineOpening)();
    $this->travel(1)->hours();
    $this->postJson(route('cash.open'), ['opening_cash' => 300000, 'notes' => 'Shift pagi'])->assertCreated();

    $this->postJson(route('cash.open'), $opening)->assertOk();
    $this->postJson(route('cash.open'), $opening)->assertOk();

    $session = CashSession::sole();
    expect($session->opening_cash)->toBe(300000)
        ->and($session->opening_notes)->toStartWith('Shift pagi')
        ->and(substr_count($session->opening_notes, 'Sari juga membuka kas offline 28 Desember 10.00'))->toBe(1);
});

test('cash opened offline never overlaps a closed session', function () {
    $opening = ($this->offlineOpening)();
    $this->travel(1)->hours();
    $this->postJson(route('cash.open'), ['opening_cash' => 0])->assertCreated();
    $this->travel(1)->hours();
    $this->postJson(route('cash.close'), ['counted_cash' => 0])->assertOk();
    $this->travel(1)->hours();

    $this->postJson(route('cash.open'), $opening)->assertOk();

    expect(CashSession::whereNull('closed_at')->sole()->opened_at->toDateTimeString())->toBe('2026-12-28 05:00:00');
});

test('cash opened offline in another outlet is not opened in the active outlet', function () {
    $opening = ($this->offlineOpening)();
    $opening['offline']['outlet_id'] = $this->other->id;

    $this->postJson(route('cash.open'), $opening)->assertUnprocessable()->assertJsonValidationErrors('offline.outlet_id');

    expect(CashSession::count())->toBe(0);
});
