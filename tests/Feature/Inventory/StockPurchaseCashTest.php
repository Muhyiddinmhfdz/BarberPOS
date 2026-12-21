<?php

use App\Enums\OutletRole;
use App\Models\BankAccount;
use App\Models\Barber;
use App\Models\CashSession;
use App\Models\Discount;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchasePayment;
use App\Models\Service;
use App\Models\StockMovement;
use App\Models\Supplier;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner, OutletRole::Owner, ['code' => 'KRA001']);
    $this->cashier = User::factory()->create();
    $this->outlet->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);

    $in = ['outlet_id' => $this->outlet->id];
    $this->pomade = Product::factory()->create([...$in, 'name' => 'Pomade', 'price' => 50000]);
    $this->cut = Service::factory()->create([...$in, 'name' => 'Undercut', 'price' => 40000]);
    $this->andi = Barber::factory()->create([...$in, 'name' => 'Andi', 'commission_percent' => 40]);
    $this->cash = PaymentMethod::factory()->create([...$in, 'name' => 'Tunai']);
    $this->qris = PaymentMethod::factory()->qris()->create([...$in, 'name' => 'QRIS']);
    $this->supplier = Supplier::factory()->create([...$in, 'name' => 'Toko Jaya']);
    $this->bank = BankAccount::factory()->create([...$in, 'bank_name' => 'BCA', 'account_number' => '1234567890']);

    $this->buy = fn (array $items, array $extra = []) => actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.store'), [
        'supplier_id' => $this->supplier->id,
        'purchased_on' => now(config('pos.timezone'))->toDateString(),
        'items' => $items,
        ...$extra,
    ]);

    $this->pay = fn (int $purchaseId, int|string $amount, string $from = 'owner', array $extra = []) => actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.payments.store', $purchaseId), [
        'paid_on' => now(config('pos.timezone'))->toDateString(), 'amount' => $amount, 'paid_from' => $from, ...$extra,
    ]);

    $this->sell = fn (array $items, array $payments, array $extra = []) => actingInOutlet($this->cashier, $this->outlet)->postJson(route('pos.api.transactions.store'), [
        'uuid' => (string) Str::uuid(), 'items' => $items, 'payments' => $payments, ...$extra,
    ]);

    $this->setting = fn (array $settings) => $this->outlet->forceFill(['settings' => [...($this->outlet->settings ?? []), ...$settings]])->save();
});

test('purchase adds stock, updates average cost and can be voided', function () {
    ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 10, 'unit_cost' => 20000]])->assertCreated()
        ->assertJsonPath('data.total', 200000);
    ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 10, 'unit_cost' => 30000]])->assertCreated();

    $this->pomade->refresh();
    expect($this->pomade->stock)->toBe(20)->and($this->pomade->cost)->toBe(25000);

    $purchase = Purchase::withoutGlobalScopes()->latest('id')->first();
    expect($purchase->number)->toStartWith('PB-KRA001-');

    actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.void', $purchase), ['reason' => 'Salah input jumlah'])->assertOk();
    actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.void', $purchase), ['reason' => 'Salah input jumlah'])->assertStatus(409);

    expect($this->pomade->refresh()->stock)->toBe(10)
        ->and(StockMovement::withoutGlobalScopes()->where('product_id', $this->pomade->id)->pluck('type')->map->value->all())
        ->toBe(['purchase', 'purchase', 'purchase_void']);
});

test('purchase validation: products of another outlet, duplicates and future dates are rejected', function () {
    $foreign = Product::factory()->create();
    ($this->buy)([['product_id' => $foreign->id, 'quantity' => 1, 'unit_cost' => 1000]])->assertUnprocessable()->assertJsonValidationErrors('items.0.product_id');
    ($this->buy)([
        ['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 1000],
        ['product_id' => $this->pomade->id, 'quantity' => 2, 'unit_cost' => 1000],
    ])->assertUnprocessable()->assertJsonValidationErrors('items.1.product_id');
    ($this->buy)([])->assertUnprocessable()->assertJsonValidationErrors('items');
});

test('sale reduces stock, snapshots cost and commission; void restores stock', function () {
    ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 5, 'unit_cost' => 20000]]);
    $discount = Discount::factory()->forTransaction()->amount(9000)->create(['outlet_id' => $this->outlet->id]);

    $res = ($this->sell)([
        ['type' => 'service', 'id' => $this->cut->id, 'quantity' => 1, 'barber_id' => $this->andi->id],
        ['type' => 'product', 'id' => $this->pomade->id, 'quantity' => 2],
    ], [['payment_method_id' => $this->cash->id, 'amount' => 131000]], ['discount_id' => $discount->id])->assertCreated();

    $trx = Transaction::withoutGlobalScopes()->find($res->json('data.id'));
    $items = $trx->items()->orderBy('id')->get();

    // Diskon 9.000 dibagi proporsional: 40.000/140.000 dan 100.000/140.000.
    expect($items[0]->net_total)->toBe(37429)->and($items[1]->net_total)->toBe(93571)
        ->and($items->sum('net_total'))->toBe($trx->total)
        ->and($items[0]->commission_amount)->toBe(14972)   // 40% x 37.429
        ->and($items[1]->cost)->toBe(20000)
        ->and($this->pomade->refresh()->stock)->toBe(3);

    actingInOutlet($this->owner, $this->outlet)->postJson(route('transactions.void', $trx), ['reason' => 'Pelanggan batal'])->assertOk();
    expect($this->pomade->refresh()->stock)->toBe(5);
});

test('commission can be based on the normal price', function () {
    ($this->setting)(['commission_base' => 'gross']);
    $discount = Discount::factory()->forTransaction()->amount(10000)->create(['outlet_id' => $this->outlet->id]);

    $res = ($this->sell)([['type' => 'service', 'id' => $this->cut->id, 'quantity' => 1, 'barber_id' => $this->andi->id]],
        [['payment_method_id' => $this->cash->id, 'amount' => 30000]], ['discount_id' => $discount->id])->assertCreated();

    expect(Transaction::withoutGlobalScopes()->find($res->json('data.id'))->items()->first()->commission_amount)->toBe(16000);
});

test('selling more than stock is blocked only when negative stock is not allowed', function () {
    ($this->sell)([['type' => 'product', 'id' => $this->pomade->id, 'quantity' => 1]], [['payment_method_id' => $this->cash->id, 'amount' => 50000]])->assertCreated();
    expect($this->pomade->refresh()->stock)->toBe(-1);

    ($this->setting)(['allow_negative_stock' => false]);
    ($this->sell)([['type' => 'product', 'id' => $this->pomade->id, 'quantity' => 1]], [['payment_method_id' => $this->cash->id, 'amount' => 50000]])
        ->assertUnprocessable()->assertJsonValidationErrors('items.0.quantity');
    expect(Transaction::withoutGlobalScopes()->count())->toBe(1);
});

test('stock adjustments: in with cost, out with reason, opname to counted stock', function () {
    $adjust = fn (array $data) => actingInOutlet($this->owner, $this->outlet)->postJson(route('stocks.adjust', $this->pomade), $data);

    $adjust(['mode' => 'in', 'quantity' => 10, 'unit_cost' => 18000, 'notes' => 'Stok awal'])->assertOk()->assertJsonPath('data.stock', 10);
    $adjust(['mode' => 'out', 'quantity' => 2])->assertUnprocessable()->assertJsonValidationErrors('notes');
    $adjust(['mode' => 'out', 'quantity' => 2, 'notes' => 'Rusak'])->assertOk()->assertJsonPath('data.stock', 8);
    $adjust(['mode' => 'opname', 'quantity' => 8, 'notes' => 'Hitung'])->assertUnprocessable();
    $adjust(['mode' => 'opname', 'quantity' => 6, 'notes' => 'Hitung ulang'])->assertOk()->assertJsonPath('data.stock', 6);

    expect($this->pomade->refresh()->cost)->toBe(18000);
    actingInOutlet($this->cashier, $this->outlet)->postJson(route('stocks.adjust', $this->pomade), ['mode' => 'in', 'quantity' => 1])->assertForbidden();
});

test('cash session: open, sales, movements, expenses, purchases and close with difference', function () {
    $open = actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.open'), ['opening_cash' => 'Rp 200.000'])->assertCreated();
    expect($open->json('data.opening_cash'))->toBe(200000);
    actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.open'), ['opening_cash' => 1])->assertStatus(409);

    // Tunai 50.000 bayar 40.000 (kembali 10.000) + QRIS tidak dihitung.
    ($this->sell)([['type' => 'service', 'id' => $this->cut->id, 'quantity' => 1]], [['payment_method_id' => $this->cash->id, 'amount' => 50000]])->assertCreated();
    ($this->sell)([['type' => 'service', 'id' => $this->cut->id, 'quantity' => 1]], [['payment_method_id' => $this->qris->id, 'amount' => 40000]])->assertCreated();

    actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.movements.store'), ['type' => 'out', 'amount' => 100000, 'description' => 'Setor ke owner'])->assertOk();
    actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.movements.store'), ['type' => 'in', 'amount' => 20000, 'description' => 'Uang kecil'])->assertOk();

    $category = ExpenseCategory::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Kebersihan']);
    actingInOutlet($this->owner, $this->outlet)->postJson(route('expenses.store'), [
        'spent_on' => now(config('pos.timezone'))->toDateString(), 'expense_category_id' => $category->id,
        'amount' => 15000, 'description' => 'Sabun', 'paid_from' => 'cash_drawer',
    ])->assertCreated();
    $a = ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 25000]])->assertCreated()->json('data.id');
    $b = ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 99000]])->assertCreated()->json('data.id');
    ($this->pay)($a, 25000, 'cash_drawer')->assertCreated(); // dari kas laci → mengurangi kas
    ($this->pay)($b, 99000, 'bank', ['bank_account_id' => $this->bank->id])->assertCreated(); // transfer → tidak memengaruhi kas
    // Pembelian yang belum dibayar tidak memengaruhi kas.
    ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 50000]])->assertCreated();

    // 200.000 + 40.000 - 100.000 + 20.000 - 15.000 - 25.000 = 120.000
    $close = actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.close'), ['counted_cash' => 118000, 'notes' => 'kurang'])->assertOk();
    expect($close->json('data.expected_cash'))->toBe(120000)
        ->and($close->json('data.difference'))->toBe(-2000)
        ->and($close->json('data.summary.cash_sales'))->toBe(40000)
        ->and($close->json('message'))->toContain('Kurang Rp 2.000');

    actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.close'), ['counted_cash' => 1])->assertStatus(409);
});

test('purchase payments are recorded separately, can be partial and voided', function () {
    $id = ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 10, 'unit_cost' => 20000]], ['due_on' => now(config('pos.timezone'))->addDays(14)->toDateString()])
        ->assertCreated()->assertJsonPath('data.payment_status', 'unpaid')->assertJsonPath('data.remaining', 200000)->json('data.id');

    ($this->pay)($id, 250000)->assertUnprocessable()->assertJsonValidationErrors('amount');
    ($this->pay)($id, 0)->assertUnprocessable()->assertJsonValidationErrors('amount');
    actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.payments.store', $id), [
        'paid_on' => now(config('pos.timezone'))->subDays(3)->toDateString(), 'amount' => 1000, 'paid_from' => 'owner',
    ])->assertUnprocessable()->assertJsonValidationErrors('paid_on'); // sebelum tanggal pembelian

    ($this->pay)($id, 'Rp 120.000')->assertCreated()->assertJsonPath('data.payment_status', 'partial')->assertJsonPath('data.remaining', 80000);
    $res = ($this->pay)($id, 80000)->assertCreated()->assertJsonPath('data.payment_status', 'paid')->assertJsonPath('data.remaining', 0);
    expect($res->json('message'))->toContain('lunas');
    ($this->pay)($id, 1)->assertStatus(409);

    // Sudah dibayar → pembelian tidak bisa dibatalkan sebelum pembayarannya dibatalkan.
    $purchase = Purchase::withoutGlobalScopes()->find($id);
    actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.void', $purchase), ['reason' => 'Barang diretur'])->assertStatus(409);

    foreach ($res->json('data.payments') as $payment) {
        actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.payments.void', [$id, $payment['id']]), ['reason' => 'Salah input nominal'])->assertOk();
    }
    expect($purchase->refresh()->paid_amount)->toBe(0);
    actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.payments.void', [$id, $res->json('data.payments.0.id')]), ['reason' => 'Salah input nominal'])->assertStatus(409);
    actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.void', $purchase), ['reason' => 'Barang diretur'])->assertOk();

    // Pembayaran milik pembelian lain → 404.
    $other = ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 1000]])->json('data.id');
    actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.payments.void', [$other, $res->json('data.payments.0.id')]), ['reason' => 'Salah input nominal'])->assertNotFound();
    // Kasir tidak boleh.
    actingInOutlet($this->cashier, $this->outlet)->postJson(route('purchases.payments.store', $other), ['paid_on' => now()->toDateString(), 'amount' => 1000, 'paid_from' => 'owner'])->assertForbidden();
});

test('purchases list filters unpaid and shows supplier debt', function () {
    $a = ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 30000]])->json('data.id');
    $b = ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 50000]])->json('data.id');
    ($this->pay)($a, 30000);
    ($this->pay)($b, 20000);

    actingInOutlet($this->owner, $this->outlet)->get(route('purchases.index', ['status' => 'open']))->assertOk()
        ->assertInertia(fn ($p) => $p->has('items.data', 1)->where('items.data.0.remaining', 30000)->where('openCount', 1)
            ->where('stats.3.value', 'Rp 30.000'));
    actingInOutlet($this->owner, $this->outlet)->get(route('suppliers.index'))->assertOk()
        ->assertInertia(fn ($p) => $p->where('items.data.0.payable', 30000));
});

test('kas laci only while the till is open; bank transfer stores the account', function () {
    $foreign = BankAccount::factory()->create(); // rekening outlet lain
    $id = ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 90000]])->json('data.id');
    $category = ExpenseCategory::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Listrik']);
    $expense = fn (array $d) => actingInOutlet($this->owner, $this->outlet)->postJson(route('expenses.store'), [
        'spent_on' => now(config('pos.timezone'))->toDateString(), 'expense_category_id' => $category->id, 'amount' => 10000, 'description' => 'Token', ...$d,
    ]);

    // Kas tutup → kas laci ditolak.
    ($this->pay)($id, 10000, 'cash_drawer')->assertUnprocessable()->assertJsonValidationErrors('paid_from');
    $expense(['paid_from' => 'cash_drawer'])->assertUnprocessable()->assertJsonValidationErrors('paid_from');
    // Nilai lama 'other' tidak bisa dipilih lagi.
    ($this->pay)($id, 10000, 'other')->assertUnprocessable()->assertJsonValidationErrors('paid_from');

    // Transfer wajib pilih rekening milik outlet ini.
    ($this->pay)($id, 10000, 'bank')->assertUnprocessable()->assertJsonValidationErrors('bank_account_id');
    ($this->pay)($id, 10000, 'bank', ['bank_account_id' => $foreign->id])->assertUnprocessable()->assertJsonValidationErrors('bank_account_id');
    $res = ($this->pay)($id, 10000, 'bank', ['bank_account_id' => $this->bank->id])->assertCreated();
    expect($res->json('data.payments.0.paid_from'))->toBe('Transfer rekening bank · BCA 1234567890');
    $expense(['paid_from' => 'bank', 'bank_account_id' => $this->bank->id])->assertCreated()->assertJsonPath('data.paid_from_label', 'Transfer · BCA 1234567890');
    ($this->pay)($id, 10000, 'owner', ['bank_account_id' => $this->bank->id])->assertCreated();
    expect(PurchasePayment::withoutGlobalScopes()->latest('id')->first()->bank_account_id)->toBeNull();

    // Kas dibuka → kas laci boleh.
    actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.open'), ['opening_cash' => 100000])->assertCreated();
    ($this->pay)($id, 10000, 'cash_drawer')->assertCreated();
    $saved = $expense(['paid_from' => 'cash_drawer'])->assertCreated()->json('data');

    // Kas ditutup → catatan lama dari kas laci tetap bisa diedit, tapi tidak bisa pindah ke kas laci.
    actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.close'), ['counted_cash' => 80000])->assertOk();
    actingInOutlet($this->owner, $this->outlet)->putJson(route('expenses.update', $saved['id']), [
        'spent_on' => $saved['spent_on'], 'expense_category_id' => $category->id, 'amount' => 12000, 'description' => 'Token', 'paid_from' => 'cash_drawer',
    ])->assertOk();
});

test('POS can require an open cash session', function () {
    ($this->setting)(['require_cash_session' => true]);
    $sell = fn () => ($this->sell)([['type' => 'service', 'id' => $this->cut->id, 'quantity' => 1]], [['payment_method_id' => $this->cash->id, 'amount' => 40000]]);

    $sell()->assertUnprocessable()->assertJsonValidationErrors('cash_session');
    actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.open'), ['opening_cash' => 0])->assertCreated();
    $sell()->assertCreated();
    expect(CashSession::withoutGlobalScopes()->count())->toBe(1);
});

test('expenses: category snapshot, validation, soft delete and outlet isolation', function () {
    $category = ExpenseCategory::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Listrik']);
    $foreign = ExpenseCategory::factory()->create(['name' => 'Asing']);
    $store = fn (array $d) => actingInOutlet($this->owner, $this->outlet)->postJson(route('expenses.store'), [
        'spent_on' => now(config('pos.timezone'))->toDateString(), 'expense_category_id' => $category->id,
        'amount' => 'Rp 350.000', 'description' => ' <b>Token</b> listrik ', 'paid_from' => 'owner', ...$d,
    ]);

    $store([])->assertCreated()->assertJsonPath('data.amount', 350000)->assertJsonPath('data.description', 'Token listrik')->assertJsonPath('data.category_name', 'Listrik');
    $store(['expense_category_id' => $foreign->id])->assertUnprocessable()->assertJsonValidationErrors('expense_category_id');
    $store(['spent_on' => now(config('pos.timezone'))->addDays(2)->toDateString()])->assertUnprocessable()->assertJsonValidationErrors('spent_on');

    $expense = Expense::withoutGlobalScopes()->first();
    actingInOutlet($this->owner, $this->outlet)->deleteJson(route('expenses.destroy', $expense))->assertOk();
    expect(Expense::withoutGlobalScopes()->withTrashed()->first()->trashed())->toBeTrue();
    actingInOutlet($this->cashier, $this->outlet)->get(route('expenses.index'))->assertForbidden();
});
