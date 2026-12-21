<?php

use App\Enums\OutletRole;
use App\Models\Discount;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner);
    $this->other = outletWith($this->owner);
    $this->as = fn (?User $user = null) => actingInOutlet($user ?? $this->owner, $this->outlet);
});

test('discounts: values are sanitized per type and saved in the current outlet', function () {
    ($this->as)()->postJson(route('discounts.store'), [
        'name' => ' <b>Member</b> ', 'type' => 'percent', 'value' => '12,5', 'scope' => 'item', 'outlet_id' => $this->other->id,
    ])->assertCreated()
        ->assertJsonPath('data.name', 'Member')
        ->assertJsonPath('data.value', 12.5)
        ->assertJsonPath('data.value_label', '12,5%');

    ($this->as)()->postJson(route('discounts.store'), ['name' => 'Pelajar', 'type' => 'amount', 'value' => 'Rp 5.000', 'scope' => 'transaction'])
        ->assertCreated()
        ->assertJsonPath('data.value', 5000)
        ->assertJsonPath('data.value_label', 'Rp 5.000')
        ->assertJsonPath('data.scope_label', 'Per transaksi');

    expect(Discount::withoutGlobalScopes()->pluck('outlet_id')->unique()->all())->toBe([$this->outlet->id]);
});

test('discounts: invalid values and duplicate names are rejected', function (array $data, string $field) {
    Discount::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Member']);

    ($this->as)()->postJson(route('discounts.store'), [...['name' => 'Baru', 'type' => 'percent', 'value' => 10, 'scope' => 'item'], ...$data])
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);
})->with([
    'persen > 100' => [['value' => 150], 'value'],
    'nol' => [['value' => 0], 'value'],
    'nominal kosong' => [['type' => 'amount', 'value' => ''], 'value'],
    'jenis asing' => [['type' => 'gratis'], 'type'],
    'berlaku asing' => [['scope' => 'semua'], 'scope'],
    'nama dobel' => [['name' => 'Member'], 'name'],
]);

test('discounts index renders for admin but not for cashier', function () {
    Discount::factory()->forTransaction()->create(['outlet_id' => $this->outlet->id]);
    $admin = User::factory()->create();
    $cashier = User::factory()->create();
    $this->outlet->users()->attach($admin, ['role' => OutletRole::Admin->value, 'is_active' => true]);
    $this->outlet->users()->attach($cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);

    ($this->as)($admin)->get(route('discounts.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p->component('Discounts/Index')->has('items.data', 1)->has('scopes', 2)->has('types', 2));

    ($this->as)($cashier)->get(route('discounts.index'))->assertForbidden();
    ($this->as)($cashier)->postJson(route('discounts.store'), ['name' => 'X', 'type' => 'percent', 'value' => 10, 'scope' => 'item'])->assertForbidden();
});
