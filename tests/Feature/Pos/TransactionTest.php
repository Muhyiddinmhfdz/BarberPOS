<?php

use App\Enums\OutletRole;
use App\Models\BankAccount;
use App\Models\Barber;
use App\Models\Customer;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Service;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner, OutletRole::Owner, ['code' => 'KMN001']);
    $this->other = outletWith($this->owner, OutletRole::Owner, ['code' => 'SLO001']);
    $this->cashier = User::factory()->create();
    $this->outlet->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);

    $in = ['outlet_id' => $this->outlet->id];
    $this->haircut = Service::factory()->create([...$in, 'name' => 'Skin Fade', 'price' => 45000]);
    $this->pomade = Product::factory()->create([...$in, 'name' => 'Pomade', 'price' => 85000]);
    $this->barber = Barber::factory()->create([...$in, 'name' => 'Andi', 'commission_percent' => 40]);
    $this->cash = PaymentMethod::factory()->create([...$in, 'name' => 'Tunai']);
    $this->qris = PaymentMethod::factory()->qris()->create($in);
    $this->transfer = PaymentMethod::factory()->transfer()->create($in);

    $this->pay = fn (array $overrides = []) => [
        'uuid' => (string) Str::uuid(),
        'items' => [
            ['type' => 'service', 'id' => $this->haircut->id, 'quantity' => 1, 'barber_id' => $this->barber->id],
            ['type' => 'product', 'id' => $this->pomade->id, 'quantity' => 2],
        ],
        'payments' => [['payment_method_id' => $this->cash->id, 'amount' => 300000]],
        ...$overrides,
    ];
});

test('bootstrap includes the active catalog of the current outlet only', function () {
    Service::factory()->create(['outlet_id' => $this->outlet->id, 'is_active' => false]);
    Service::factory()->create(['outlet_id' => $this->other->id]);

    actingInOutlet($this->cashier, $this->outlet)
        ->getJson(route('pos.api.bootstrap'))
        ->assertOk()
        ->assertJsonCount(1, 'catalog.services')
        ->assertJsonPath('catalog.services.0.name', 'Skin Fade')
        ->assertJsonCount(1, 'catalog.products')
        ->assertJsonCount(1, 'catalog.barbers')
        ->assertJsonCount(3, 'catalog.payment_methods')
        ->assertJsonPath('catalog.payment_methods.0.type', 'cash')
        ->assertJsonPath('catalog.payment_methods.2.type', 'transfer');
});

test('cashier saves a transaction and the server computes every amount', function () {
    $response = actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            // harga dari browser diabaikan
            'items' => [
                ['type' => 'service', 'id' => $this->haircut->id, 'quantity' => 1, 'barber_id' => $this->barber->id, 'price' => 1],
                ['type' => 'product', 'id' => $this->pomade->id, 'quantity' => 2, 'price' => 1],
            ],
            'total' => 1,
        ]))
        ->assertCreated()
        ->assertJsonPath('data.total', 215000)
        ->assertJsonPath('data.paid_amount', 300000)
        ->assertJsonPath('data.change_amount', 85000)
        ->assertJsonPath('data.items.0.barber', 'Andi')
        ->assertJsonPath('data.cashier', $this->cashier->name);

    expect($response->json('data.number'))->toMatch('/^KMN001-\d{8}-0001$/');

    $trx = Transaction::sole();
    expect($trx->outlet_id)->toBe($this->outlet->id)
        ->and($trx->user_id)->toBe($this->cashier->id)
        ->and($trx->items)->toHaveCount(2)
        ->and($trx->items[0]->barber_commission_percent)->toBe(40.0)
        ->and($trx->items[1]->subtotal)->toBe(170000)
        ->and($trx->payments->sole()->method_name)->toBe('Tunai');
});

test('item and transaction discounts (amount and percent) are applied in order', function () {
    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            'items' => [
                ['type' => 'service', 'id' => $this->haircut->id, 'quantity' => 1, 'discount_type' => 'amount', 'discount_value' => '5.000'],
                ['type' => 'product', 'id' => $this->pomade->id, 'quantity' => 2, 'discount_type' => 'percent', 'discount_value' => '10'],
            ],
            // subtotal 215.000 - diskon item (5.000 + 17.000) = 193.000, lalu diskon 12,5% = 24.125
            'discount_type' => 'percent',
            'discount_value' => '12,5',
            'payments' => [['payment_method_id' => $this->cash->id, 'amount' => 168875]],
        ]))
        ->assertCreated()
        ->assertJsonPath('data.subtotal', 215000)
        ->assertJsonPath('data.item_discount', 22000)
        ->assertJsonPath('data.discount_amount', 24125)
        ->assertJsonPath('data.total', 168875)
        ->assertJsonPath('data.change_amount', 0);
});

test('split payment combines cash, qris and transfer with change from cash', function () {
    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            'payments' => [
                ['payment_method_id' => $this->transfer->id, 'amount' => 100000, 'reference' => 'TRX-889'],
                ['payment_method_id' => $this->qris->id, 'amount' => 50000],
                ['payment_method_id' => $this->cash->id, 'amount' => 100000, 'reference' => 'ignored'],
            ],
        ]))
        ->assertCreated()
        ->assertJsonCount(3, 'data.payments')
        ->assertJsonPath('data.change_amount', 35000)
        ->assertJsonPath('data.payments.0.reference', 'TRX-889')
        ->assertJsonPath('data.payments.2.reference', null);

    expect(Transaction::sole()->payments->first()->bank_account)->toContain(BankAccount::withoutGlobalScopes()->find($this->transfer->bank_account_id)->account_number);
});

test('payment rules: underpaid, non-cash overpay and duplicate methods are rejected', function (array $payments, string $field) {
    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)(['payments' => array_map(fn ($p) => [...$p, 'payment_method_id' => $this->{$p['payment_method_id']}->id], $payments)]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);

    expect(Transaction::count())->toBe(0);
})->with([
    'kurang bayar' => [[['payment_method_id' => 'cash', 'amount' => 200000]], 'payments'],
    'qris lebih dari total' => [[['payment_method_id' => 'qris', 'amount' => 250000]], 'payments'],
    'tanpa pembayaran' => [[], 'payments'],
    'metode dobel' => [[['payment_method_id' => 'cash', 'amount' => 100000], ['payment_method_id' => 'cash', 'amount' => 200000]], 'payments.1.payment_method_id'],
]);

test('discount limits are enforced', function (array $overrides, string $field) {
    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)($overrides))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);
})->with([
    'item nominal > harga' => [['items' => [['type' => 'service', 'id' => 0, 'quantity' => 1]]], 'items.0.id'],
    'transaksi persen > 100' => [['discount_type' => 'percent', 'discount_value' => 150], 'discount_value'],
    'transaksi nominal > total' => [['discount_type' => 'amount', 'discount_value' => 999999], 'discount_value'],
]);

test('item discount larger than the line is rejected', function () {
    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            'items' => [['type' => 'service', 'id' => $this->haircut->id, 'quantity' => 1, 'discount_type' => 'amount', 'discount_value' => 50000]],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('items.0.discount_value');
});

test('items, barbers, customers and payment methods of another outlet are rejected', function () {
    $in = ['outlet_id' => $this->other->id];
    $foreign = [
        'service' => Service::factory()->create($in),
        'barber' => Barber::factory()->create($in),
        'customer' => Customer::factory()->create($in),
        'method' => PaymentMethod::factory()->create($in),
    ];

    actingInOutlet($this->owner, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            'customer_id' => $foreign['customer']->id,
            'items' => [['type' => 'service', 'id' => $foreign['service']->id, 'quantity' => 1]],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('customer_id');

    actingInOutlet($this->owner, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            'items' => [['type' => 'service', 'id' => $foreign['service']->id, 'quantity' => 1, 'barber_id' => $foreign['barber']->id]],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['items.0.id']);

    actingInOutlet($this->owner, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            'items' => [['type' => 'service', 'id' => $this->haircut->id, 'quantity' => 1, 'barber_id' => $foreign['barber']->id]],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['items.0.barber_id']);

    actingInOutlet($this->owner, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            'payments' => [['payment_method_id' => $foreign['method']->id, 'amount' => 300000]],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['payments.0.payment_method_id']);

    expect(Transaction::withoutGlobalScopes()->count())->toBe(0);
});

test('inactive items and a barber on a product are rejected', function () {
    $this->pomade->update(['is_active' => false]);

    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            'items' => [
                ['type' => 'product', 'id' => $this->pomade->id, 'quantity' => 1],
                ['type' => 'service', 'id' => $this->haircut->id, 'quantity' => 1],
            ],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('items.0.id');

    $this->pomade->update(['is_active' => true]);

    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            'items' => [['type' => 'product', 'id' => $this->pomade->id, 'quantity' => 1, 'barber_id' => $this->barber->id]],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('items.0.barber_id');
});

test('sending the same uuid twice does not create a duplicate transaction', function () {
    $payload = ($this->pay)();

    actingInOutlet($this->cashier, $this->outlet)->postJson(route('pos.api.transactions.store'), $payload)->assertCreated();
    actingInOutlet($this->cashier, $this->outlet)->postJson(route('pos.api.transactions.store'), $payload)
        ->assertOk()
        ->assertJsonPath('message', fn ($m) => str_contains($m, 'sudah tersimpan'));

    expect(Transaction::count())->toBe(1);
});

test('receipt numbers increase per outlet per day', function () {
    foreach (range(1, 3) as $_) {
        actingInOutlet($this->cashier, $this->outlet)->postJson(route('pos.api.transactions.store'), ($this->pay)())->assertCreated();
    }

    $date = now(config('pos.timezone'))->format('Ymd');
    expect(Transaction::orderBy('id')->pluck('number')->all())
        ->toBe(["KMN001-{$date}-0001", "KMN001-{$date}-0002", "KMN001-{$date}-0003"]);
});

test('a customer is stored with the transaction and can be searched', function () {
    $budi = Customer::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Budi Santoso', 'phone' => '081299990000']);
    Customer::factory()->create(['outlet_id' => $this->other->id, 'name' => 'Budi Lain']);

    actingInOutlet($this->cashier, $this->outlet)
        ->getJson(route('pos.api.customers', ['search' => 'budi']))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $budi->id);

    actingInOutlet($this->cashier, $this->outlet)
        ->getJson(route('pos.api.customers', ['search' => '9999']))
        ->assertJsonPath('data.0.id', $budi->id);

    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)(['customer_id' => $budi->id]))
        ->assertCreated()
        ->assertJsonPath('data.customer', 'Budi Santoso');
});

test('input is sanitized and malformed payloads are rejected', function () {
    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)([
            'notes' => '  <b>Rapikan</b> poni  ',
            'payments' => [['payment_method_id' => $this->cash->id, 'amount' => 'Rp 300.000']],
        ]))
        ->assertCreated()
        ->assertJsonPath('data.notes', 'Rapikan poni');

    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)(['items' => 'hack', 'uuid' => 'not-a-uuid']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['items', 'uuid']);

    actingInOutlet($this->cashier, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)(['items' => []]))
        ->assertUnprocessable()
        ->assertJsonPath('errors.items.0', 'Keranjang masih kosong.');
});

test('users who are not a member of the outlet cannot transact there', function () {
    $stranger = User::factory()->create();

    actingInOutlet($stranger, $this->outlet)
        ->postJson(route('pos.api.transactions.store'), ($this->pay)())
        ->assertStatus(409); // outlet di session bukan miliknya -> diminta pilih outlet lagi

    expect(Transaction::withoutGlobalScopes()->count())->toBe(0);
});
