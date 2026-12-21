<?php

use App\Enums\OutletRole;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner);

    $this->admin = User::factory()->create();
    $this->cashier = User::factory()->create();
    $this->outlet->users()->attach($this->admin, ['role' => OutletRole::Admin->value]);
    $this->outlet->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value]);
});

dataset('access matrix', [
    // url, owner, admin, cashier
    ['/dashboard', 200, 200, 200],
    ['/pos', 200, 200, 200],
    ['/transactions', 200, 200, 200],
    ['/customers', 200, 200, 200],
    ['/barbers', 200, 200, 403],
    ['/services', 200, 200, 403],
    ['/products', 200, 200, 403],
    ['/cash', 200, 200, 200],
    ['/stocks', 200, 200, 403],
    ['/stocks/movements', 200, 200, 403],
    ['/purchases', 200, 200, 403],
    ['/suppliers', 200, 200, 403],
    ['/expenses', 200, 200, 403],
    ['/expense-categories', 200, 200, 403],
    ['/reports', 200, 200, 403],
    ['/settings', 200, 403, 403],
    ['/management/outlets', 200, 403, 403],
    ['/management/outlets/create', 200, 403, 403],
    ['/management/users', 200, 403, 403],
    ['/management/users/create', 200, 403, 403],
]);

test('backend enforces role permissions per outlet', function (string $url, int $owner, int $admin, int $cashier) {
    actingInOutlet($this->owner, $this->outlet)->get($url)->assertStatus($owner);
    actingInOutlet($this->admin, $this->outlet)->get($url)->assertStatus($admin);
    actingInOutlet($this->cashier, $this->outlet)->get($url)->assertStatus($cashier);
})->with('access matrix');

test('cashier cannot create outlets even by posting directly', function () {
    actingInOutlet($this->cashier, $this->outlet)
        ->post('/management/outlets', ['name' => 'Hack', 'code' => 'HACK01'])
        ->assertForbidden();
});

test('sidebar only receives menus the role can access', function () {
    actingInOutlet($this->cashier, $this->outlet)->get('/dashboard')
        ->assertInertia(fn (Assert $page) => $page
            ->where('menu', fn ($menu) => collect($menu)->pluck('key')->all() === ['pos', 'transactions', 'cash', 'attendance-kiosk', 'customers'])
            ->where('can', fn ($can) => $can['pos'] && ! $can['reports'] && ! $can['manage.outlets'] && ! $can['manage.users']));

    actingInOutlet($this->owner, $this->outlet)->get('/dashboard')
        ->assertInertia(fn (Assert $page) => $page
            ->has('menu', collect(config('pos.modules'))->filter(fn ($m) => $m['sidebar'] ?? true)->count())
            ->where('can', fn ($can) => $can['manage.outlets'] && $can['manage.users']));
});

test('role is per outlet: owner in one outlet, admin in another', function () {
    $second = outletWith(User::factory()->create());
    $second->users()->attach($this->owner, ['role' => OutletRole::Admin->value]);

    actingInOutlet($this->owner, $this->outlet)->get('/management/users')->assertOk();
    actingInOutlet($this->owner, $second)->get('/management/users')->assertForbidden();
});

test('owner can only edit outlets they own', function () {
    $foreign = outletWith(User::factory()->create());

    actingInOutlet($this->owner, $this->outlet)->get(route('management.outlets.edit', $foreign))->assertForbidden();
    $this->put(route('management.outlets.update', $foreign), ['name' => 'X', 'code' => 'XXX001'])->assertForbidden();
    $this->patch(route('management.outlets.toggle', $foreign))->assertForbidden();
});

test('owner who is only admin in another outlet cannot edit that outlet', function () {
    $second = outletWith(User::factory()->create());
    $second->users()->attach($this->owner, ['role' => OutletRole::Admin->value]);

    actingInOutlet($this->owner, $this->outlet)->get(route('management.outlets.edit', $second))->assertForbidden();
});

test('forbidden pages render the React error page with status 403', function () {
    actingInOutlet($this->cashier, $this->outlet)
        ->get('/management/outlets')
        ->assertForbidden()
        ->assertInertia(fn (Assert $page) => $page->component('Error')->where('status', 403));
});
