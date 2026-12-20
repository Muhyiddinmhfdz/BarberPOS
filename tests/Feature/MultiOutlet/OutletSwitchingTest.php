<?php

use App\Enums\OutletRole;
use App\Models\User;
use App\Services\CurrentOutletService;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->kemuning = outletWith($this->owner, attributes: ['name' => 'Barber Kemuning', 'code' => 'KMN001']);
    $this->solo = outletWith($this->owner, attributes: ['name' => 'Barber Solo', 'code' => 'SLO001']);

    $this->cashier = User::factory()->create();
    $this->kemuning->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value]);
});

// FLOW 3: Owner Kemuning -> switch -> Solo
test('owner switches outlet without logging out and dashboard follows', function () {
    actingInOutlet($this->owner, $this->kemuning)
        ->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('outlet.id', $this->kemuning->id));

    $this->post(route('outlets.switch', $this->solo))->assertRedirect(route('dashboard'));

    $this->assertAuthenticatedAs($this->owner);
    expect(session(CurrentOutletService::SESSION_KEY))->toBe($this->solo->id);

    $this->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page->where('outlet.id', $this->solo->id));
});

// FLOW 4: Cashier Kemuning -> Outlet Solo = 403
test('cashier cannot switch to an outlet they do not belong to', function () {
    actingInOutlet($this->cashier, $this->kemuning)
        ->post(route('outlets.switch', $this->solo))
        ->assertForbidden();

    expect(session(CurrentOutletService::SESSION_KEY))->toBe($this->kemuning->id);
});

test('switching via GET is not allowed (state change requires POST + CSRF)', function () {
    actingInOutlet($this->cashier, $this->kemuning)
        ->get('/outlets/switch/'.$this->solo->id)
        ->assertMethodNotAllowed();
});

test('a tampered session outlet id is discarded', function () {
    actingInOutlet($this->cashier, $this->solo) // session menunjuk outlet yang tidak boleh diakses
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('outlet.id', $this->kemuning->id));
});

test('outlet_id from the query string is ignored', function () {
    actingInOutlet($this->cashier, $this->kemuning)
        ->get('/dashboard?outlet_id='.$this->solo->id)
        ->assertInertia(fn (Assert $page) => $page->where('outlet.id', $this->kemuning->id));
});

test('inactive membership loses access to the outlet', function () {
    $this->solo->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value, 'is_active' => false]);

    actingInOutlet($this->cashier, $this->kemuning)
        ->post(route('outlets.switch', $this->solo))
        ->assertForbidden();
});

test('inactive outlet cannot be selected', function () {
    $this->solo->update(['is_active' => false]);

    actingInOutlet($this->owner, $this->kemuning)
        ->post(route('outlets.switch', $this->solo))
        ->assertForbidden();
});

test('access revoked mid-session forces the user out of that outlet', function () {
    $this->solo->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value]);
    actingInOutlet($this->cashier, $this->solo)->get('/dashboard')->assertOk();

    $this->solo->users()->detach($this->cashier);

    $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('outlet.id', $this->kemuning->id));
});

test('user with memberships but no active outlet sees an empty select page', function () {
    $this->kemuning->users()->updateExistingPivot($this->cashier->id, ['is_active' => false]);

    $this->actingAs($this->cashier)->get('/dashboard')->assertRedirect(route('outlets.select'));
    $this->get('/outlets/select')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Outlets/Select')->has('choices', 0));
});
