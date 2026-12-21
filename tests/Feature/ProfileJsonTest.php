<?php

use App\Enums\OutletRole;
use App\Models\PaymentMethod;
use App\Models\Service;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

test('profile is updated via JSON with sanitized input', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->patchJson('/profile', [
        'name' => '  <b>Budi</b> Santoso ',
        'username' => ' Budi.Kasir ',
        'email' => 'budi@example.com',
    ])->assertOk()
        ->assertJsonPath('message', 'Profil berhasil disimpan.')
        ->assertJsonPath('data.name', 'Budi Santoso')
        ->assertJsonPath('data.username', 'budi.kasir');

    expect($user->refresh()->username)->toBe('budi.kasir');
});

test('profile JSON update returns validation errors', function () {
    User::factory()->create(['username' => 'dipakai']);
    $user = User::factory()->create();

    $this->actingAs($user)->patchJson('/profile', ['name' => '', 'username' => 'dipakai', 'email' => 'bukan-email'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['name', 'username', 'email']);
});

test('password is changed via JSON; wrong current or same password is rejected', function () {
    $user = User::factory()->create(['password' => Hash::make('rahasia-lama')]);

    $this->actingAs($user)->putJson('/password', [
        'current_password' => 'salah',
        'password' => 'RahasiaBaru#2026',
        'password_confirmation' => 'RahasiaBaru#2026',
    ])->assertUnprocessable()->assertJsonValidationErrors('current_password');

    $this->actingAs($user)->putJson('/password', [
        'current_password' => 'rahasia-lama',
        'password' => 'rahasia-lama',
        'password_confirmation' => 'rahasia-lama',
    ])->assertUnprocessable()->assertJsonValidationErrors('password');

    $this->actingAs($user)->putJson('/password', [
        'current_password' => 'rahasia-lama',
        'password' => 'RahasiaBaru#2026',
        'password_confirmation' => 'RahasiaBaru#2026',
    ])->assertOk()->assertJsonPath('message', 'Password berhasil diubah.');

    expect(Hash::check('RahasiaBaru#2026', $user->refresh()->password))->toBeTrue();
});

test('account with transactions cannot be deleted and stays logged in', function () {
    $owner = User::factory()->create();
    $outlet = outletWith($owner, OutletRole::Owner);
    $cashier = User::factory()->create();
    $outlet->users()->attach($cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);
    $service = Service::factory()->create(['outlet_id' => $outlet->id, 'price' => 40000]);
    $cash = PaymentMethod::factory()->create(['outlet_id' => $outlet->id]);

    actingInOutlet($cashier, $outlet)->postJson(route('pos.api.transactions.store'), [
        'uuid' => (string) Str::uuid(),
        'items' => [['type' => 'service', 'id' => $service->id, 'quantity' => 1]],
        'payments' => [['payment_method_id' => $cash->id, 'amount' => 40000]],
    ])->assertCreated();

    actingInOutlet($cashier, $outlet)->get('/profile')
        ->assertInertia(fn (Assert $page) => $page->where('deleteBlock', fn ($v) => str_contains($v, 'transaksi')));

    actingInOutlet($cashier, $outlet)->deleteJson('/profile', ['password' => 'password'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('password');

    expect($cashier->fresh())->not->toBeNull();
    $this->assertAuthenticatedAs($cashier);
});

test('account without transactions is deleted via JSON', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->get('/profile')->assertInertia(fn (Assert $page) => $page->where('deleteBlock', null)->has('memberSince'));

    $this->actingAs($user)->deleteJson('/profile', ['password' => 'password'])
        ->assertOk()
        ->assertJsonStructure(['redirect']);

    $this->assertGuest();
    expect($user->fresh())->toBeNull();
});
