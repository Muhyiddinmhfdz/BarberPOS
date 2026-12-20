<?php

use App\Enums\OutletRole;
use App\Models\Barber;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Service;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outletA = outletWith($this->owner);
    $this->outletB = outletWith($this->owner);
});

/*
| Pola CRUD sama untuk keempat modul: [route, model, payload valid].
*/
dataset('modules', [
    'layanan' => ['services', Service::class, ['name' => 'Potong Rambut', 'price' => 35000, 'duration_minutes' => 30, 'is_active' => true]],
    'produk' => ['products', Product::class, ['name' => 'Pomade', 'price' => 85000, 'is_active' => true]],
    'barber' => ['barbers', Barber::class, ['name' => 'Andi', 'phone' => '0812-3456-7890', 'commission_percent' => 40, 'is_active' => true]],
    'pelanggan' => ['customers', Customer::class, ['name' => 'Budi', 'phone' => '081234567890', 'is_member' => true]],
]);

test('index and create pages render', function (string $route, string $model) {
    $model::factory()->create(['outlet_id' => $this->outletA->id, 'name' => 'Data A']);
    $model::factory()->create(['outlet_id' => $this->outletB->id, 'name' => 'Data B']);

    $page = ucfirst($route);

    actingInOutlet($this->owner, $this->outletA)
        ->get(route("{$route}.index"))
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p
            ->component("{$page}/Index")
            ->has('items.data', 1)
            ->where('items.data.0.name', 'Data A')
            ->where('trashedCount', 0));

    actingInOutlet($this->owner, $this->outletA)
        ->get(route("{$route}.create"))
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p->component("{$page}/Form")->where('item', null));
})->with('modules');

test('store saves into the current outlet and ignores a forged outlet_id', function (string $route, string $model, array $payload) {
    actingInOutlet($this->owner, $this->outletA)
        ->post(route("{$route}.store"), [...$payload, 'outlet_id' => $this->outletB->id])
        ->assertRedirect(route("{$route}.index"))
        ->assertSessionHasNoErrors();

    $item = $model::withoutGlobalScopes()->sole();
    expect($item->outlet_id)->toBe($this->outletA->id)
        ->and($item->name)->toBe($payload['name']);
})->with('modules');

test('update changes the record', function (string $route, string $model, array $payload) {
    $item = $model::factory()->create(['outlet_id' => $this->outletA->id]);

    actingInOutlet($this->owner, $this->outletA)
        ->get(route("{$route}.edit", $item))
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p->where('item.id', $item->id));

    actingInOutlet($this->owner, $this->outletA)
        ->put(route("{$route}.update", $item), [...$payload, 'name' => 'Nama Baru'])
        ->assertRedirect(route("{$route}.index"))
        ->assertSessionHasNoErrors();

    expect($item->fresh()->name)->toBe('Nama Baru');
})->with('modules');

test('delete is a soft delete and can be restored', function (string $route, string $model) {
    $item = $model::factory()->create(['outlet_id' => $this->outletA->id]);

    actingInOutlet($this->owner, $this->outletA)
        ->delete(route("{$route}.destroy", $item))
        ->assertRedirect();

    $this->assertSoftDeleted($item);

    actingInOutlet($this->owner, $this->outletA)
        ->get(route("{$route}.index"))
        ->assertInertia(fn (Assert $p) => $p->has('items.data', 0)->where('trashedCount', 1));

    actingInOutlet($this->owner, $this->outletA)
        ->get(route("{$route}.index", ['trashed' => 1]))
        ->assertInertia(fn (Assert $p) => $p
            ->has('items.data', 1)
            ->where('items.data.0.id', $item->id)
            ->where('filters.trashed', true));

    actingInOutlet($this->owner, $this->outletA)
        ->patch(route("{$route}.restore", $item))
        ->assertRedirect();

    $this->assertNotSoftDeleted($item);
})->with('modules');

test('records of another outlet return 404', function (string $route, string $model, array $payload) {
    $foreign = $model::factory()->create(['outlet_id' => $this->outletB->id]);

    $as = fn () => actingInOutlet($this->owner, $this->outletA);

    $as()->get(route("{$route}.edit", $foreign))->assertNotFound();
    $as()->put(route("{$route}.update", $foreign), $payload)->assertNotFound();
    $as()->delete(route("{$route}.destroy", $foreign))->assertNotFound();

    $foreign->delete();
    $as()->patch(route("{$route}.restore", $foreign))->assertNotFound();

    $this->assertSoftDeleted($foreign);
})->with('modules');

test('search filters by name', function () {
    Service::factory()->create(['outlet_id' => $this->outletA->id, 'name' => 'Potong Rambut']);
    Service::factory()->create(['outlet_id' => $this->outletA->id, 'name' => 'Creambath']);

    actingInOutlet($this->owner, $this->outletA)
        ->get(route('services.index', ['search' => 'potong']))
        ->assertInertia(fn (Assert $p) => $p
            ->has('items.data', 1)
            ->where('items.data.0.name', 'Potong Rambut')
            ->where('filters.search', 'potong'));
});

test('names are unique per outlet, reusable in another outlet and after deletion', function () {
    Service::factory()->create(['outlet_id' => $this->outletA->id, 'name' => 'Potong Rambut']);
    Service::factory()->create(['outlet_id' => $this->outletB->id, 'name' => 'Creambath']);
    $payload = ['price' => 30000, 'is_active' => true];

    actingInOutlet($this->owner, $this->outletA)
        ->post(route('services.store'), [...$payload, 'name' => 'Potong Rambut'])
        ->assertSessionHasErrors('name');

    // Nama yang sama di outlet lain boleh.
    actingInOutlet($this->owner, $this->outletA)
        ->post(route('services.store'), [...$payload, 'name' => 'Creambath'])
        ->assertSessionHasNoErrors();

    // Setelah dihapus (soft delete), nama boleh dipakai lagi.
    Service::withoutGlobalScopes()->where('name', 'Potong Rambut')->first()->delete();

    actingInOutlet($this->owner, $this->outletA)
        ->post(route('services.store'), [...$payload, 'name' => 'Potong Rambut'])
        ->assertSessionHasNoErrors();
});

test('update keeps its own name without a uniqueness error', function () {
    $service = Service::factory()->create(['outlet_id' => $this->outletA->id, 'name' => 'Potong Rambut']);

    actingInOutlet($this->owner, $this->outletA)
        ->put(route('services.update', $service), ['name' => 'Potong Rambut', 'price' => 40000, 'is_active' => true])
        ->assertSessionHasNoErrors();

    expect($service->fresh()->price)->toBe(40000);
});

test('input is validated', function () {
    $as = fn () => actingInOutlet($this->owner, $this->outletA);

    $as()->post(route('services.store'), ['name' => '', 'price' => -1, 'duration_minutes' => 0])
        ->assertSessionHasErrors(['name', 'price', 'duration_minutes']);

    $as()->post(route('barbers.store'), ['name' => 'Andi', 'commission_percent' => 120])
        ->assertSessionHasErrors('commission_percent');

    $as()->post(route('customers.store'), ['name' => 'Budi', 'email' => 'bukan-email'])
        ->assertSessionHasErrors('email');
});

test('customer phone is normalized and unique per outlet', function () {
    $as = fn () => actingInOutlet($this->owner, $this->outletA);

    $as()->post(route('customers.store'), ['name' => 'Budi', 'phone' => '0812-3456 7890'])->assertSessionHasNoErrors();
    expect(Customer::withoutGlobalScopes()->sole()->phone)->toBe('081234567890');

    $as()->post(route('customers.store'), ['name' => 'Budi Lain', 'phone' => '081234567890'])
        ->assertSessionHasErrors('phone');
});

test('cashier can manage customers but cannot delete or restore them', function () {
    $cashier = User::factory()->create();
    $this->outletA->users()->attach($cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);
    $customer = Customer::factory()->create(['outlet_id' => $this->outletA->id]);
    $as = fn () => actingInOutlet($cashier, $this->outletA);

    $as()->get(route('customers.index'))->assertOk();
    $as()->post(route('customers.store'), ['name' => 'Pelanggan Baru'])->assertSessionHasNoErrors();
    $as()->put(route('customers.update', $customer), ['name' => 'Ganti Nama'])->assertSessionHasNoErrors();
    $as()->delete(route('customers.destroy', $customer))->assertForbidden();

    $customer->delete();
    $as()->patch(route('customers.restore', $customer))->assertForbidden();
    $this->assertSoftDeleted($customer);
});

test('cashier cannot touch services, products or barbers', function (string $route, string $model, array $payload) {
    $cashier = User::factory()->create();
    $this->outletA->users()->attach($cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);
    $item = $model::factory()->create(['outlet_id' => $this->outletA->id]);
    $as = fn () => actingInOutlet($cashier, $this->outletA);

    $as()->get(route("{$route}.index"))->assertForbidden();
    $as()->post(route("{$route}.store"), $payload)->assertForbidden();
    $as()->put(route("{$route}.update", $item), $payload)->assertForbidden();
    $as()->delete(route("{$route}.destroy", $item))->assertForbidden();

    expect($model::withoutGlobalScopes()->count())->toBe(1);
})->with([
    'layanan' => ['services', Service::class, ['name' => 'X', 'price' => 1]],
    'produk' => ['products', Product::class, ['name' => 'X', 'price' => 1]],
    'barber' => ['barbers', Barber::class, ['name' => 'X', 'commission_percent' => 1]],
]);

test('admin can delete customers', function () {
    $admin = User::factory()->create();
    $this->outletA->users()->attach($admin, ['role' => OutletRole::Admin->value, 'is_active' => true]);
    $customer = Customer::factory()->create(['outlet_id' => $this->outletA->id]);

    actingInOutlet($admin, $this->outletA)->delete(route('customers.destroy', $customer))->assertRedirect();

    $this->assertSoftDeleted($customer);
});
