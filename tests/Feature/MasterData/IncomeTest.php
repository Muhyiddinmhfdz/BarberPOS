<?php

use App\Enums\OutletRole;
use App\Models\BankAccount;
use App\Models\Income;
use App\Models\Outlet;
use App\Models\User;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner);
    $this->cashier = User::factory()->create();
    $this->outlet->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);
    $this->as = fn (?User $user = null) => actingInOutlet($user ?? $this->owner, $this->outlet);

    $in = ['outlet_id' => $this->outlet->id];
    $this->kas = BankAccount::factory()->create([...$in, 'type' => 'cash', 'bank_name' => 'Kas', 'account_number' => null, 'account_holder' => null]);
    // Rekening tidak ditandai "untuk pembelian" tetap boleh menerima uang masuk.
    $this->bca = BankAccount::factory()->create([...$in, 'bank_name' => 'BCA', 'account_number' => '1230000010', 'for_purchases' => false]);
    $this->foreign = BankAccount::factory()->create(['outlet_id' => Outlet::factory()->create()->id]);

    $this->today = now(config('pos.timezone'))->toDateString();
    $this->income = fn (int $accountId, array $extra = []) => ($this->as)()->postJson(route('incomes.store'), [
        'received_on' => $this->today, 'kind' => 'capital', 'amount' => 5000000, 'description' => '  Modal awal <b>usaha</b> ', 'bank_account_id' => $accountId, ...$extra,
    ]);
});

test('owner records capital into a bank account; data is sanitized and listed', function () {
    ($this->income)($this->bca->id)->assertCreated()
        ->assertJsonPath('data.kind', 'capital')
        ->assertJsonPath('data.received_to', 'bank')
        ->assertJsonPath('data.received_to_label', 'BCA 1230000010')
        ->assertJsonPath('data.description', 'Modal awal usaha');

    ($this->income)($this->bca->id, ['kind' => 'other', 'amount' => 250000, 'description' => 'Sewa kursi'])->assertCreated();

    ($this->as)()->get(route('incomes.index', ['kind' => 'other']))->assertOk()->assertInertia(fn ($p) => $p
        ->component('Incomes/Index')
        ->has('items.data', 1)->where('items.data.0.description', 'Sewa kursi')
        ->has('banks', 2)->has('kinds', 2));
});

test('income validation: kind, future date, inactive or foreign account', function () {
    ($this->income)($this->bca->id, ['kind' => 'hibah'])->assertUnprocessable()->assertJsonValidationErrors('kind');
    ($this->income)($this->bca->id, ['received_on' => now(config('pos.timezone'))->addDay()->toDateString()])->assertUnprocessable()->assertJsonValidationErrors('received_on');
    ($this->income)($this->foreign->id)->assertUnprocessable()->assertJsonValidationErrors('bank_account_id');
    $this->bca->forceFill(['is_active' => false])->save();
    ($this->income)($this->bca->id)->assertUnprocessable()->assertJsonValidationErrors('bank_account_id');
    expect(Income::withoutGlobalScopes()->count())->toBe(0);
});

test('income into the cash account needs an open till and adds to the drawer', function () {
    ($this->income)($this->kas->id)->assertUnprocessable()->assertJsonPath('errors.bank_account_id.0', fn ($m) => str_contains($m, 'Kas laci sedang tutup'));

    ($this->as)($this->cashier)->postJson(route('cash.open'), ['opening_cash' => 100000])->assertCreated();
    ($this->income)($this->kas->id, ['amount' => 50000])->assertCreated()->assertJsonPath('data.received_to', 'cash_drawer');

    $close = ($this->as)($this->cashier)->postJson(route('cash.close'), ['counted_cash' => 150000])->assertOk();
    expect($close->json('data.expected_cash'))->toBe(150000)->and($close->json('data.summary.incomes'))->toBe(50000);

    // Catatan lama di kas tetap bisa diedit walau kas sudah tutup, kecuali nominal & akunnya.
    $income = Income::withoutGlobalScopes()->sole();
    ($this->as)()->putJson(route('incomes.update', $income->id), [
        'received_on' => $this->today, 'kind' => 'capital', 'amount' => 50000, 'description' => 'Modal', 'bank_account_id' => $this->kas->id,
    ])->assertOk()->assertJsonPath('data.description', 'Modal');
});

test('profit report adds other income but not capital', function () {
    ($this->income)($this->bca->id)->assertCreated();
    ($this->income)($this->bca->id, ['kind' => 'other', 'amount' => 250000, 'description' => 'Sewa kursi'])->assertCreated();

    ($this->as)()->get(route('reports.index', ['tab' => 'profit']))->assertOk()->assertInertia(fn ($p) => $p
        ->where('data.other_income', 250000)
        ->where('data.capital', 5000000)
        ->where('data.net_profit', 250000));
});

test('cashier cannot open incomes', function () {
    ($this->as)($this->cashier)->get(route('incomes.index'))->assertForbidden();
});
