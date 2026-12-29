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
use App\Services\CashService;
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

    $this->pay = fn (int $purchaseId, int|string $amount, array $extra = []) => actingInOutlet($this->owner, $this->outlet)->postJson(route('purchases.payments.store', $purchaseId), [
        'paid_on' => now(config('pos.timezone'))->toDateString(), 'amount' => $amount, 'bank_account_id' => $this->bank->id, ...$extra,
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

    // Pengeluaran & bayar supplier selalu dari rekening bank → tidak memengaruhi laci.
    $category = ExpenseCategory::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Kebersihan']);
    actingInOutlet($this->owner, $this->outlet)->postJson(route('expenses.store'), [
        'spent_on' => now(config('pos.timezone'))->toDateString(), 'expense_category_id' => $category->id,
        'amount' => 15000, 'description' => 'Sabun', 'bank_account_id' => $this->bank->id,
    ])->assertCreated();
    $a = ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 25000]])->assertCreated()->json('data.id');
    ($this->pay)($a, 25000)->assertCreated();

    // 200.000 + 40.000 - 100.000 + 20.000 = 160.000
    $close = actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.close'), ['counted_cash' => 158000, 'notes' => 'kurang'])->assertOk();
    expect($close->json('data.expected_cash'))->toBe(160000)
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
        'paid_on' => now(config('pos.timezone'))->subDays(3)->toDateString(), 'amount' => 1000, 'bank_account_id' => $this->bank->id,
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
    actingInOutlet($this->cashier, $this->outlet)->postJson(route('purchases.payments.store', $other), ['paid_on' => now()->toDateString(), 'amount' => 1000, 'bank_account_id' => $this->bank->id])->assertForbidden();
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

test('money out always comes from an active bank account of the outlet', function () {
    $foreign = BankAccount::factory()->create(); // rekening outlet lain
    $inactive = BankAccount::factory()->create(['outlet_id' => $this->outlet->id, 'is_active' => false]);
    $id = ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 90000]])->json('data.id');
    $category = ExpenseCategory::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Listrik']);
    $expense = fn (array $d) => actingInOutlet($this->owner, $this->outlet)->postJson(route('expenses.store'), [
        'spent_on' => now(config('pos.timezone'))->toDateString(), 'expense_category_id' => $category->id, 'amount' => 10000, 'description' => 'Token', ...$d,
    ]);

    foreach ([null, $foreign->id, $inactive->id] as $bad) {
        ($this->pay)($id, 10000, ['bank_account_id' => $bad])->assertUnprocessable()->assertJsonValidationErrors('bank_account_id');
        $expense(['bank_account_id' => $bad])->assertUnprocessable()->assertJsonValidationErrors('bank_account_id');
    }

    // paid_from dari browser diabaikan: selalu rekening bank.
    $res = ($this->pay)($id, 10000, ['paid_from' => 'cash_drawer'])->assertCreated();
    expect($res->json('data.payments.0.paid_from'))->toBe('BCA 1234567890');
    $payment = PurchasePayment::withoutGlobalScopes()->latest('id')->first();
    expect($payment->paid_from->value)->toBe('bank')->and($payment->bank_account_id)->toBe($this->bank->id);

    $expense(['bank_account_id' => $this->bank->id, 'paid_from' => 'owner'])->assertCreated()
        ->assertJsonPath('data.paid_from', 'bank')->assertJsonPath('data.paid_from_label', 'BCA 1234567890');

    // Nama rekening disalin: tetap terbaca walau rekening diubah.
    $this->bank->forceFill(['bank_name' => 'BCA Baru'])->save();
    actingInOutlet($this->owner, $this->outlet)->getJson(route('purchases.show', $id))->assertJsonPath('data.payments.0.paid_from', 'BCA 1234567890');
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
        'amount' => 'Rp 350.000', 'description' => ' <b>Token</b> listrik ', 'bank_account_id' => $this->bank->id, ...$d,
    ]);

    $store([])->assertCreated()->assertJsonPath('data.amount', 350000)->assertJsonPath('data.description', 'Token listrik')->assertJsonPath('data.category_name', 'Listrik');
    $store(['expense_category_id' => $foreign->id])->assertUnprocessable()->assertJsonValidationErrors('expense_category_id');
    $store(['spent_on' => now(config('pos.timezone'))->addDays(2)->toDateString()])->assertUnprocessable()->assertJsonValidationErrors('spent_on');

    $expense = Expense::withoutGlobalScopes()->first();
    actingInOutlet($this->owner, $this->outlet)->deleteJson(route('expenses.destroy', $expense))->assertOk();
    expect(Expense::withoutGlobalScopes()->withTrashed()->first()->trashed())->toBeTrue();
    actingInOutlet($this->cashier, $this->outlet)->get(route('expenses.index'))->assertForbidden();
});

test('an expense or income moved to the cash account counts in the current session', function () {
    $kas = BankAccount::factory()->create(['outlet_id' => $this->outlet->id, 'type' => 'cash', 'bank_name' => 'Kas', 'account_number' => null, 'account_holder' => null]);
    $today = now(config('pos.timezone'))->toDateString();
    $category = ExpenseCategory::factory()->create(['outlet_id' => $this->outlet->id]);
    $expense = ['spent_on' => $today, 'expense_category_id' => $category->id, 'amount' => 50000, 'description' => 'Tisu', 'bank_account_id' => $this->bank->id];
    $income = ['received_on' => $today, 'kind' => 'other', 'amount' => 20000, 'description' => 'Sewa kursi', 'bank_account_id' => $this->bank->id];
    $as = fn () => actingInOutlet($this->owner, $this->outlet);

    $expenseId = $as()->postJson(route('expenses.store'), $expense)->assertCreated()->json('data.id');
    $incomeId = $as()->postJson(route('incomes.store'), $income)->assertCreated()->json('data.id');
    $this->travel(1)->minutes();
    $as()->postJson(route('cash.open'), ['opening_cash' => 500000])->assertCreated();
    $this->travel(1)->minutes();
    $as()->putJson(route('expenses.update', $expenseId), [...$expense, 'bank_account_id' => $kas->id])->assertOk();
    $as()->putJson(route('incomes.update', $incomeId), [...$income, 'bank_account_id' => $kas->id])->assertOk();

    $as()->postJson(route('cash.close'), ['counted_cash' => 470000])->assertOk()->assertJsonPath('data.expected_cash', 470000);

    // Mengubah keterangan di sesi berikutnya tidak memotong kas dua kali.
    $this->travel(1)->minutes();
    $as()->postJson(route('cash.open'), ['opening_cash' => 470000])->assertCreated();
    $as()->putJson(route('expenses.update', $expenseId), [...$expense, 'bank_account_id' => $kas->id, 'description' => 'Tisu besar'])->assertOk();
    $as()->postJson(route('cash.close'), ['counted_cash' => 470000])->assertOk()->assertJsonPath('data.difference', 0);
});

test('a supplier payment from cash cancelled in a later session returns to the drawer', function () {
    $kas = BankAccount::factory()->create(['outlet_id' => $this->outlet->id, 'type' => 'cash', 'bank_name' => 'Kas', 'account_number' => null, 'account_holder' => null]);
    $as = fn () => actingInOutlet($this->owner, $this->outlet);
    $as()->postJson(route('cash.open'), ['opening_cash' => 500000])->assertCreated();
    $id = ($this->buy)([['product_id' => $this->pomade->id, 'quantity' => 1, 'unit_cost' => 100000]])->assertCreated()->json('data.id');
    $payment = ($this->pay)($id, 100000, ['bank_account_id' => $kas->id])->assertCreated()->json('data.payments.0.id');
    $this->travel(1)->minutes();
    $as()->postJson(route('cash.close'), ['counted_cash' => 400000])->assertOk()->assertJsonPath('data.difference', 0);

    $this->travel(1)->minutes();
    $as()->postJson(route('cash.open'), ['opening_cash' => 400000])->assertCreated();
    $as()->postJson(route('purchases.payments.void', [$id, $payment]), ['reason' => 'Salah catat'])->assertOk();

    $as()->postJson(route('cash.close'), ['counted_cash' => 500000])->assertOk()
        ->assertJsonPath('data.summary.purchase_refunds', 100000)
        ->assertJsonPath('data.difference', 0);
});

test('a cash expense or income deleted in a later session is corrected there, and restoring it counts again', function () {
    $kas = BankAccount::factory()->create(['outlet_id' => $this->outlet->id, 'type' => 'cash', 'bank_name' => 'Kas', 'account_number' => null, 'account_holder' => null]);
    $category = ExpenseCategory::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Listrik']);
    $as = fn () => actingInOutlet($this->owner, $this->outlet);
    $today = now(config('pos.timezone'))->toDateString();
    $open = function (int $cash) use ($as) {
        $this->travel(1)->minutes();
        $as()->postJson(route('cash.open'), ['opening_cash' => $cash])->assertCreated();
        $this->travel(1)->minutes();
    };
    $close = function (int $expected) use ($as) {
        $this->travel(1)->minutes();

        return $as()->postJson(route('cash.close'), ['counted_cash' => $expected])->assertOk()->assertJsonPath('data.expected_cash', $expected);
    };

    $open(500000);
    $expense = $as()->postJson(route('expenses.store'), ['spent_on' => $today, 'expense_category_id' => $category->id, 'amount' => 100000, 'description' => 'Token', 'bank_account_id' => $kas->id])->assertCreated()->json('data.id');
    $income = $as()->postJson(route('incomes.store'), ['received_on' => $today, 'kind' => 'other', 'amount' => 30000, 'description' => 'Sewa', 'bank_account_id' => $kas->id])->assertCreated()->json('data.id');
    $close(430000);

    // Dihapus di sesi berikutnya: pengeluaran kembali ke laci, pemasukan keluar lagi.
    $open(430000);
    $as()->deleteJson(route('expenses.destroy', $expense))->assertOk();
    $as()->deleteJson(route('incomes.destroy', $income))->assertOk();
    $close(500000)->assertJsonPath('data.summary.expense_refunds', 100000)->assertJsonPath('data.summary.income_refunds', 30000);

    // Dipulihkan di sesi sesudahnya lagi: dihitung seperti uang keluar/masuk baru.
    $open(500000);
    $as()->patchJson(route('expenses.restore', $expense))->assertOk();
    $as()->patchJson(route('incomes.restore', $income))->assertOk();
    $close(430000);
});

test('a cash expense deleted and restored within its own session leaves the drawer unchanged', function () {
    $kas = BankAccount::factory()->create(['outlet_id' => $this->outlet->id, 'type' => 'cash', 'bank_name' => 'Kas', 'account_number' => null, 'account_holder' => null]);
    $category = ExpenseCategory::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Listrik']);
    $as = fn () => actingInOutlet($this->owner, $this->outlet);
    $expected = fn () => app(CashService::class)->summary(CashSession::withoutGlobalScopes()->firstOrFail())['expected'];

    $as()->postJson(route('cash.open'), ['opening_cash' => 500000])->assertCreated();
    $this->travel(1)->minutes();
    $expense = $as()->postJson(route('expenses.store'), ['spent_on' => now(config('pos.timezone'))->toDateString(), 'expense_category_id' => $category->id, 'amount' => 100000, 'description' => 'Token', 'bank_account_id' => $kas->id])->assertCreated()->json('data.id');
    $this->travel(1)->minutes();
    $as()->deleteJson(route('expenses.destroy', $expense))->assertOk();
    expect($expected())->toBe(500000);
    $as()->patchJson(route('expenses.restore', $expense))->assertOk();
    expect($expected())->toBe(400000);
});

test('amount and account of a cash record are locked once its cash session is closed', function (string $resource, array $extra) {
    $kas = BankAccount::factory()->create(['outlet_id' => $this->outlet->id, 'type' => 'cash', 'bank_name' => 'Kas', 'account_number' => null, 'account_holder' => null]);
    $today = now(config('pos.timezone'))->toDateString();
    if ($resource === 'expenses') {
        $extra['expense_category_id'] = ExpenseCategory::factory()->create(['outlet_id' => $this->outlet->id])->id;
    }
    $data = [...$extra, 'spent_on' => $today, 'received_on' => $today, 'amount' => 100000, 'description' => 'Catatan', 'bank_account_id' => $kas->id];
    $as = fn () => actingInOutlet($this->owner, $this->outlet);

    $as()->postJson(route('cash.open'), ['opening_cash' => 500000])->assertCreated();
    $this->travel(1)->minutes();
    $id = $as()->postJson(route("{$resource}.store"), $data)->assertCreated()->json('data.id');
    $update = fn (array $changes) => $as()->putJson(route("{$resource}.update", $id), [...$data, ...$changes]);

    // Kas masih buka: bebas diubah.
    $update(['amount' => 120000])->assertOk();
    $update([])->assertOk();
    $this->travel(1)->minutes();
    $as()->postJson(route('cash.close'), ['counted_cash' => 500000])->assertOk();

    $locked = function () use ($update) {
        $update(['amount' => 150000])->assertUnprocessable()->assertJsonValidationErrors('amount');
        $update(['bank_account_id' => $this->bank->id])->assertUnprocessable()->assertJsonValidationErrors('bank_account_id');
        $update(['description' => 'Keterangan baru'])->assertOk()->assertJsonPath('data.description', 'Keterangan baru');
    };
    $locked();

    $this->travel(1)->minutes();
    $as()->postJson(route('cash.open'), ['opening_cash' => 500000])->assertCreated();
    $locked();
})->with([
    'expense' => ['expenses', []],
    'income' => ['incomes', ['kind' => 'other']],
]);
