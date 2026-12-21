<?php

use App\Enums\OutletRole;
use App\Models\BankAccount;
use App\Models\PaymentMethod;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner);
    $this->other = outletWith($this->owner);
    $this->as = fn (?User $user = null) => actingInOutlet($user ?? $this->owner, $this->outlet);
});

test('bank accounts: create with sanitized number, unique per outlet', function () {
    ($this->as)()->postJson(route('bank-accounts.store'), [
        'bank_name' => ' BCA ', 'account_number' => '123-456 7890', 'account_holder' => '<b>Barber</b> Kemuning', 'outlet_id' => $this->other->id,
    ])->assertCreated()->assertJsonPath('data.account_number', '1234567890');

    $bank = BankAccount::withoutGlobalScopes()->sole();
    expect($bank->outlet_id)->toBe($this->outlet->id)->and($bank->account_holder)->toBe('Barber Kemuning');

    ($this->as)()->postJson(route('bank-accounts.store'), ['bank_name' => 'BCA', 'account_number' => '1234567890', 'account_holder' => 'X'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.account_number.0', 'Rekening ini sudah terdaftar di outlet ini.');

    // outlet lain boleh punya nomor yang sama
    actingInOutlet($this->owner, $this->other)
        ->postJson(route('bank-accounts.store'), ['bank_name' => 'BCA', 'account_number' => '1234567890', 'account_holder' => 'X'])
        ->assertCreated();
});

test('bank accounts index renders with stats sorted by bank name', function () {
    BankAccount::factory()->create(['outlet_id' => $this->outlet->id, 'bank_name' => 'Mandiri']);
    BankAccount::factory()->create(['outlet_id' => $this->outlet->id, 'bank_name' => 'BCA']);

    ($this->as)()->get(route('bank-accounts.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p
            ->component('BankAccounts/Index')
            ->has('items.data', 2)
            ->where('items.data.0.bank_name', 'BCA')
            ->where('filters.sort', 'bank_name')
            ->has('stats', 4));
});

test('a bank account used by a payment method cannot be deleted or deactivated', function () {
    $method = PaymentMethod::factory()->transfer()->create(['outlet_id' => $this->outlet->id, 'name' => 'Transfer BCA']);
    $bank = BankAccount::withoutGlobalScopes()->find($method->bank_account_id);

    ($this->as)()->deleteJson(route('bank-accounts.destroy', $bank))
        ->assertStatus(409)
        ->assertJsonPath('message', fn ($m) => str_contains($m, 'Transfer BCA'));
    ($this->as)()->patchJson(route('bank-accounts.toggle', $bank))->assertStatus(409);

    expect($bank->fresh()->is_active)->toBeTrue()->and($bank->fresh()->trashed())->toBeFalse();
});

test('payment methods: transfer needs a bank account, cash must not have one', function () {
    $bank = BankAccount::factory()->create(['outlet_id' => $this->outlet->id]);

    ($this->as)()->postJson(route('payment-methods.store'), ['name' => 'Transfer', 'type' => 'transfer'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('bank_account_id');

    ($this->as)()->postJson(route('payment-methods.store'), ['name' => 'Tunai', 'type' => 'cash', 'bank_account_id' => $bank->id])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('bank_account_id');

    ($this->as)()->postJson(route('payment-methods.store'), ['name' => 'QRIS', 'type' => 'bitcoin'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('type');

    ($this->as)()->postJson(route('payment-methods.store'), ['name' => 'Transfer BCA', 'type' => 'transfer', 'bank_account_id' => $bank->id])
        ->assertCreated()
        ->assertJsonPath('data.type_label', 'Transfer')
        ->assertJsonPath('data.bank_account', $bank->label());

    ($this->as)()->postJson(route('payment-methods.store'), ['name' => 'QRIS', 'type' => 'qris'])->assertCreated();
});

test('payment methods cannot use a bank account of another outlet', function () {
    $foreign = BankAccount::factory()->create(['outlet_id' => $this->other->id]);

    ($this->as)()->postJson(route('payment-methods.store'), ['name' => 'Transfer', 'type' => 'transfer', 'bank_account_id' => $foreign->id])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('bank_account_id');
});

test('payment methods index offers types and active bank accounts, filterable by type', function () {
    PaymentMethod::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Tunai']);
    PaymentMethod::factory()->qris()->create(['outlet_id' => $this->outlet->id]);
    BankAccount::factory()->create(['outlet_id' => $this->outlet->id, 'is_active' => false]);

    ($this->as)()->get(route('payment-methods.index', ['type' => 'qris']))
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p
            ->component('PaymentMethods/Index')
            ->has('items.data', 1)
            ->where('items.data.0.type', 'qris')
            ->where('filters.type', 'qris')
            ->has('types', 3)
            ->has('bankAccounts', 0));
});

test('cashiers cannot manage bank accounts or payment methods', function () {
    $cashier = User::factory()->create();
    $this->outlet->users()->attach($cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);

    ($this->as)($cashier)->get(route('payment-methods.index'))->assertForbidden();
    ($this->as)($cashier)->postJson(route('bank-accounts.store'), [])->assertForbidden();
});
