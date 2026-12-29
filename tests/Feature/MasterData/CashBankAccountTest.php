<?php

use App\Enums\OutletRole;
use App\Models\BankAccount;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\PaymentMethod;
use App\Models\User;
use App\Services\OutletService;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner);
    $this->cashier = User::factory()->create();
    $this->outlet->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);
    $this->as = fn (?User $user = null) => actingInOutlet($user ?? $this->owner, $this->outlet);

    $in = ['outlet_id' => $this->outlet->id];
    $this->kas = BankAccount::factory()->create([...$in, 'type' => 'cash', 'bank_name' => 'Kas', 'account_number' => null, 'account_holder' => null]);
    $this->bca = BankAccount::factory()->create([...$in, 'bank_name' => 'BCA', 'account_number' => '1230000010']);
    $this->category = ExpenseCategory::factory()->create([...$in, 'name' => 'Kebersihan']);
    $this->expense = fn (int $accountId, int $amount = 10000) => ($this->as)()->postJson(route('expenses.store'), [
        'spent_on' => now(config('pos.timezone'))->toDateString(), 'expense_category_id' => $this->category->id,
        'amount' => $amount, 'description' => 'Sabun', 'bank_account_id' => $accountId,
    ]);
});

test('cash account needs only a name; bank account still needs number & holder', function () {
    ($this->as)()->postJson(route('bank-accounts.store'), ['type' => 'cash', 'bank_name' => 'Kas Kecil', 'account_number' => '999999', 'account_holder' => 'X'])
        ->assertCreated()->assertJsonPath('data.type', 'cash')->assertJsonPath('data.account_number', null)->assertJsonPath('data.account_holder', null);
    ($this->as)()->postJson(route('bank-accounts.store'), ['type' => 'cash', 'bank_name' => 'Kas'])
        ->assertUnprocessable()->assertJsonValidationErrors('bank_name');
    ($this->as)()->postJson(route('bank-accounts.store'), ['type' => 'bank', 'bank_name' => 'BRI'])
        ->assertUnprocessable()->assertJsonValidationErrors(['account_number', 'account_holder']);
    ($this->as)()->postJson(route('bank-accounts.store'), ['type' => 'tabungan', 'bank_name' => 'X'])
        ->assertUnprocessable()->assertJsonValidationErrors('type');
});

test('only accounts marked for purchases can pay; cash account needs an open till and cuts the drawer', function () {
    $this->bca->forceFill(['for_purchases' => false])->save();
    ($this->expense)($this->bca->id)->assertUnprocessable()->assertJsonValidationErrors('bank_account_id');

    // Kas tutup → akun kas ditolak.
    ($this->expense)($this->kas->id)->assertUnprocessable()->assertJsonPath('errors.bank_account_id.0', fn ($m) => str_contains($m, 'Kas laci sedang tutup'));

    ($this->as)($this->cashier)->postJson(route('cash.open'), ['opening_cash' => 100000])->assertCreated();
    ($this->expense)($this->kas->id, 15000)->assertCreated()->assertJsonPath('data.paid_from', 'cash_drawer')->assertJsonPath('data.paid_from_label', 'Kas');

    $close = ($this->as)($this->cashier)->postJson(route('cash.close'), ['counted_cash' => 85000])->assertOk();
    expect($close->json('data.expected_cash'))->toBe(85000)->and($close->json('data.summary.expenses'))->toBe(15000);

    // Catatan lama dari kas tetap bisa diedit walau kas sudah tutup, kecuali nominal & akunnya.
    $expense = Expense::withoutGlobalScopes()->sole();
    ($this->as)()->putJson(route('expenses.update', $expense->id), [
        'spent_on' => $expense->spent_on->toDateString(), 'expense_category_id' => $this->category->id, 'amount' => 15000, 'description' => 'Sabun', 'bank_account_id' => $this->kas->id,
    ])->assertOk();
});

test('purchase form only lists accounts for purchases, cash locked while the till is closed', function () {
    BankAccount::factory()->create(['outlet_id' => $this->outlet->id, 'bank_name' => 'BRI', 'for_purchases' => false]);

    ($this->as)()->get(route('purchases.index'))->assertOk()->assertInertia(fn ($p) => $p
        ->has('options.banks', 2)
        ->where('options.banks.0.type', 'cash')->where('options.banks.0.available', false)
        ->where('options.banks.1.label', 'BCA 1230000010')->where('options.banks.1.available', true));
});

test('payment methods only use bank accounts marked for sales', function () {
    $this->bca->forceFill(['for_sales' => false])->save();
    foreach ([$this->kas->id, $this->bca->id] as $id) {
        ($this->as)()->postJson(route('payment-methods.store'), ['name' => 'Transfer '.$id, 'type' => 'transfer', 'bank_account_id' => $id])
            ->assertUnprocessable()->assertJsonValidationErrors('bank_account_id');
    }

    $this->bca->forceFill(['for_sales' => true])->save();
    ($this->as)()->postJson(route('payment-methods.store'), ['name' => 'Transfer BCA', 'type' => 'transfer', 'bank_account_id' => $this->bca->id])->assertCreated();
    expect(PaymentMethod::withoutGlobalScopes()->count())->toBe(1);

    // Dipakai metode bayar → tidak bisa dimatikan untuk penjualan / diganti jadi kas.
    $update = fn (array $d) => ($this->as)()->putJson(route('bank-accounts.update', $this->bca), [
        'type' => 'bank', 'bank_name' => 'BCA', 'account_number' => '1230000010', 'account_holder' => 'Barber', 'for_sales' => true, 'for_purchases' => true, ...$d,
    ]);
    $update(['for_sales' => false])->assertUnprocessable()->assertJsonValidationErrors('for_sales');
    $update(['type' => 'cash'])->assertUnprocessable()->assertJsonValidationErrors('type');
    $update(['for_purchases' => false])->assertOk();
});

test('new outlets get a Kas account automatically', function () {
    $outlet = app(OutletService::class)->createForOwner($this->owner, ['name' => 'Barber Baru', 'code' => 'BRU001']);

    $kas = BankAccount::forOutlet($outlet)->sole();
    expect($kas->type)->toBe('cash')->and($kas->bank_name)->toBe('Kas')->and($kas->for_purchases)->toBeTrue();
});
