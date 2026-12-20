<?php

use App\Enums\OutletRole;
use App\Models\User;
use Illuminate\Support\Facades\Gate;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create(['name' => 'Owner']);
    $this->kemuning = outletWith($this->owner, attributes: ['name' => 'Barber Kemuning', 'code' => 'KMN001']);
    $this->solo = outletWith($this->owner, attributes: ['name' => 'Barber Solo', 'code' => 'SLO001']);

    $this->cashier = User::factory()->create(['username' => 'kasir1']);
    $this->kemuning->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value]);
});

test('POS page renders the React POS screen', function () {
    actingInOutlet($this->cashier, $this->kemuning)->get('/pos')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Pos/Index')->where('outlet.code', 'KMN001'));
});

test('bootstrap API returns data of the active outlet only', function () {
    actingInOutlet($this->cashier, $this->kemuning)
        ->getJson(route('pos.api.bootstrap'))
        ->assertOk()
        ->assertJsonPath('user.username', 'kasir1')
        ->assertJsonPath('outlet.code', 'KMN001')
        ->assertJsonPath('role.value', 'cashier')
        ->assertJsonCount(1, 'outlets')
        ->assertJsonMissing(['code' => 'SLO001']);
});

test('bootstrap API follows outlet switching', function () {
    actingInOutlet($this->owner, $this->kemuning)->getJson(route('pos.api.bootstrap'))->assertJsonPath('outlet.code', 'KMN001');

    $this->post(route('outlets.switch', $this->solo));

    $this->getJson(route('pos.api.bootstrap'))->assertJsonPath('outlet.code', 'SLO001');
});

test('bootstrap API ignores outlet_id sent by the frontend', function () {
    actingInOutlet($this->cashier, $this->kemuning)
        ->getJson(route('pos.api.bootstrap').'?outlet_id='.$this->solo->id)
        ->assertJsonPath('outlet.code', 'KMN001');
});

test('API answers JSON instead of redirects', function () {
    $this->getJson(route('pos.api.bootstrap'))->assertUnauthorized();

    $this->actingAs($this->owner) // 2 outlet, belum memilih
        ->getJson(route('pos.api.bootstrap'))
        ->assertStatus(409)
        ->assertJsonPath('redirect', route('outlets.select'));
});

test('users without the pos ability cannot open POS or its API', function () {
    Gate::before(fn ($user, $ability) => $ability === 'pos' ? false : null);

    actingInOutlet($this->cashier, $this->kemuning)->getJson(route('pos.api.bootstrap'))->assertForbidden();
    $this->get('/pos')->assertForbidden();
});
