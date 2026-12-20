<?php

use App\Enums\OutletRole;
use App\Models\Outlet;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner, attributes: ['name' => 'Barber Kemuning', 'code' => 'KMN001']);
});

test('owner sees and creates outlets and becomes owner of the new one', function () {
    actingInOutlet($this->owner, $this->outlet)->get('/management/outlets')->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Management/Outlets/Index')->where('outlets.0.name', 'Barber Kemuning'));

    $this->post('/management/outlets', [
        'name' => 'Barber Karanganyar', 'code' => 'kra001', 'address' => 'Karanganyar',
        'phone' => '0271 123', 'email' => 'kra@example.com', 'is_active' => '1',
    ])->assertRedirect(route('management.outlets.index'));

    $new = Outlet::where('code', 'KRA001')->firstOrFail();
    expect($this->owner->isOwnerOf($new))->toBeTrue();
});

test('owner edits an outlet', function () {
    actingInOutlet($this->owner, $this->outlet)
        ->put(route('management.outlets.update', $this->outlet), [
            'name' => 'Barber Kemuning Baru', 'code' => 'KMN001', 'is_active' => '1',
        ])->assertRedirect(route('management.outlets.index'));

    expect($this->outlet->fresh()->name)->toBe('Barber Kemuning Baru');
});

test('owner can deactivate another outlet but not the active one', function () {
    $solo = outletWith($this->owner, attributes: ['code' => 'SLO001']);

    actingInOutlet($this->owner, $this->outlet)
        ->patch(route('management.outlets.toggle', $this->outlet))
        ->assertSessionHasErrors('is_active');
    expect($this->outlet->fresh()->is_active)->toBeTrue();

    $this->patch(route('management.outlets.toggle', $solo))->assertSessionHasNoErrors();
    expect($solo->fresh()->is_active)->toBeFalse();

    // Outlet nonaktif tetap terlihat di management, tapi tidak bisa dipilih.
    $this->get('/management/outlets')->assertInertia(fn (Assert $page) => $page->where('outlets', fn ($o) => collect($o)->contains('code', 'SLO001')));
    $this->post(route('outlets.switch', $solo))->assertForbidden();
});

test('outlet code must be unique', function () {
    outletWith($this->owner, attributes: ['code' => 'SLO001']);

    actingInOutlet($this->owner, $this->outlet)
        ->post('/management/outlets', ['name' => 'Dup', 'code' => 'slo001'])
        ->assertSessionHasErrors('code');
});

test('sole owner cannot delete their account', function () {
    actingInOutlet($this->owner, $this->outlet)
        ->delete('/profile', ['password' => 'password'])
        ->assertSessionHasErrors('password');

    expect($this->owner->fresh())->not->toBeNull();
});

test('a co-owned outlet does not block account deletion', function () {
    $coOwner = User::factory()->create();
    $this->outlet->users()->attach($coOwner, ['role' => OutletRole::Owner->value]);

    $this->actingAs($coOwner)->delete('/profile', ['password' => 'password'])->assertRedirect('/');

    expect($coOwner->fresh())->toBeNull();
});
