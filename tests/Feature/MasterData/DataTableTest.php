<?php

use App\Enums\OutletRole;
use App\Models\Barber;
use App\Models\Customer;
use App\Models\Service;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner);
    $this->other = outletWith($this->owner);

    foreach ([['Cukur', 15000, true], ['Potong', 35000, true], ['Creambath', 50000, false]] as [$name, $price, $active]) {
        Service::factory()->create(['outlet_id' => $this->outlet->id, 'name' => $name, 'price' => $price, 'is_active' => $active]);
    }
    Service::factory()->create(['outlet_id' => $this->other->id, 'name' => 'Outlet lain', 'price' => 999999]);
});

test('sorting is done on the server with a whitelist', function () {
    actingInOutlet($this->owner, $this->outlet)
        ->get(route('services.index', ['sort' => 'price', 'direction' => 'desc']))
        ->assertInertia(fn (Assert $p) => $p
            ->where('filters.sort', 'price')
            ->where('filters.direction', 'desc')
            ->where('items.data.0.name', 'Creambath')
            ->where('items.data.2.name', 'Cukur'));

    // Kolom di luar whitelist diabaikan -> kembali ke urut nama.
    actingInOutlet($this->owner, $this->outlet)
        ->get(route('services.index', ['sort' => 'outlet_id', 'direction' => 'sideways']))
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p
            ->where('filters.sort', 'name')
            ->where('filters.direction', 'asc')
            ->where('items.data.0.name', 'Creambath'));
});

test('per page is limited to allowed values and paginates', function () {
    actingInOutlet($this->owner, $this->outlet)
        ->get(route('services.index', ['per_page' => 10]))
        ->assertInertia(fn (Assert $p) => $p->where('filters.per_page', 10)->where('items.per_page', 10)->where('items.total', 3));

    actingInOutlet($this->owner, $this->outlet)
        ->get(route('services.index', ['per_page' => 100000]))
        ->assertInertia(fn (Assert $p) => $p->where('filters.per_page', 20));

    Service::factory()->count(12)->sequence(fn ($seq) => ['name' => 'Layanan '.$seq->index])->create(['outlet_id' => $this->outlet->id]);

    actingInOutlet($this->owner, $this->outlet)
        ->get(route('services.index', ['per_page' => 10, 'page' => 2]))
        ->assertInertia(fn (Assert $p) => $p->has('items.data', 5)->where('items.current_page', 2)->where('items.last_page', 2));
});

test('status filter and stats', function () {
    actingInOutlet($this->owner, $this->outlet)
        ->get(route('services.index', ['status' => 'inactive']))
        ->assertInertia(fn (Assert $p) => $p
            ->has('items.data', 1)
            ->where('items.data.0.name', 'Creambath')
            ->where('stats.0.value', 3)
            ->where('stats.1.value', 2)
            ->where('stats.2.value', 1)
            ->where('stats.3.value', 'Rp 25.000'));
});

test('search escapes LIKE wildcards', function () {
    actingInOutlet($this->owner, $this->outlet)
        ->get(route('services.index', ['search' => '%']))
        ->assertInertia(fn (Assert $p) => $p->has('items.data', 0));
});

test('trashed tab sorts by deletion time by default', function () {
    Service::withoutGlobalScopes()->where('name', 'Cukur')->first()->delete();
    $this->travel(1)->minute();
    Service::withoutGlobalScopes()->where('name', 'Potong')->first()->delete();

    actingInOutlet($this->owner, $this->outlet)
        ->get(route('services.index', ['trashed' => 1]))
        ->assertInertia(fn (Assert $p) => $p
            ->where('filters.sort', 'deleted_at')
            ->where('items.data.0.name', 'Potong')
            ->where('items.data.1.name', 'Cukur'));
});

test('status can be toggled from the table', function () {
    $service = Service::withoutGlobalScopes()->where('name', 'Creambath')->first();

    actingInOutlet($this->owner, $this->outlet)
        ->patchJson(route('services.toggle', $service))
        ->assertOk()
        ->assertJsonPath('message', 'Layanan Creambath diaktifkan.')
        ->assertJsonPath('data.is_active', true);

    expect($service->fresh()->is_active)->toBeTrue();
});

test('toggle is scoped to the current outlet and blocked for cashiers', function () {
    $foreign = Service::withoutGlobalScopes()->where('name', 'Outlet lain')->first();

    actingInOutlet($this->owner, $this->outlet)->patchJson(route('services.toggle', $foreign))->assertNotFound();

    $cashier = User::factory()->create();
    $this->outlet->users()->attach($cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);
    $barber = Barber::factory()->create(['outlet_id' => $this->outlet->id]);

    actingInOutlet($cashier, $this->outlet)->patchJson(route('barbers.toggle', $barber))->assertForbidden();
});

test('customers can be filtered by member type', function () {
    Customer::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Member A', 'is_member' => true]);
    Customer::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Umum B', 'is_member' => false]);

    actingInOutlet($this->owner, $this->outlet)
        ->get(route('customers.index', ['member' => 'member']))
        ->assertInertia(fn (Assert $p) => $p
            ->has('items.data', 1)
            ->where('items.data.0.name', 'Member A')
            ->where('filters.member', 'member')
            ->where('stats.0.value', 2)
            ->where('stats.1.value', 1));

    expect(fn () => route('customers.toggle', 1))->toThrow(Exception::class);
});
