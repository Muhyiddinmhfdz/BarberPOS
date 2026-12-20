<?php

use App\Models\Customer;
use App\Models\Outlet;
use App\Models\Service;
use App\Models\User;
use Illuminate\Support\Facades\Log;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner);
    $this->as = fn () => actingInOutlet($this->owner, $this->outlet);
});

test('input is sanitized before validation and saving', function () {
    ($this->as)()->postJson(route('services.store'), [
        'name' => '  <script>alert("x")</script>Potong   <b>Rambut</b> ',
        'price' => 'Rp 35.000',
        'duration_minutes' => '30',
        'description' => "Termasuk <img src=x onerror=alert(1)>keramas\r\n\r\n\r\n\r\nstyling",
        'is_active' => 'true',
    ])->assertCreated();

    $service = Service::withoutGlobalScopes()->sole();
    expect($service->name)->toBe('alert("x")Potong Rambut')
        ->and($service->price)->toBe(35000)
        ->and($service->description)->toBe("Termasuk keramas\n\nstyling")
        ->and($service->is_active)->toBeTrue();
});

test('customer phone +62 and 08 are treated as the same number', function () {
    ($this->as)()->postJson(route('customers.store'), ['name' => 'Budi', 'phone' => '+62 812-3456-7890', 'email' => ' BUDI@Mail.com '])->assertCreated();

    expect(Customer::withoutGlobalScopes()->sole())
        ->phone->toBe('081234567890')
        ->email->toBe('budi@mail.com');

    ($this->as)()->postJson(route('customers.store'), ['name' => 'Budi 2', 'phone' => '081234567890'])
        ->assertJsonValidationErrors('phone');
});

test('injected arrays and tag-only input are rejected by validation', function () {
    ($this->as)()->postJson(route('services.store'), ['name' => ['a' => 'b'], 'price' => ['1']])
        ->assertJsonValidationErrors(['name', 'price']);

    ($this->as)()->postJson(route('services.store'), ['name' => '<b></b>', 'price' => 1000])
        ->assertJsonValidationErrors('name');
});

test('unexpected errors are caught, logged and answered with a safe message', function () {
    Log::spy();
    Service::creating(fn () => throw new RuntimeException('SQLSTATE detail rahasia'));

    ($this->as)()->postJson(route('services.store'), ['name' => 'Potong', 'price' => 1000])
        ->assertStatus(500)
        ->assertExactJson(['message' => 'Layanan gagal disimpan. Silakan coba lagi.']);

    Log::shouldHaveReceived('error')->once();
    expect(Service::withoutGlobalScopes()->count())->toBe(0);
});

test('failed changes are rolled back', function () {
    $service = Service::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Lama', 'price' => 1000]);
    Service::updated(fn () => throw new RuntimeException('gagal setelah update'));

    ($this->as)()->putJson(route('services.update', $service), ['name' => 'Baru', 'price' => 2000])
        ->assertStatus(500);

    expect($service->fresh())->name->toBe('Lama')->price->toBe(1000);
});

test('management forms return to the form with an error message when something fails', function () {
    Outlet::creating(fn () => throw new RuntimeException('db down'));

    ($this->as)()->from(route('management.outlets.create'))
        ->post(route('management.outlets.store'), ['name' => 'Outlet Baru', 'code' => 'new 01'])
        ->assertRedirect(route('management.outlets.create'))
        ->assertSessionHas('error', 'Outlet gagal dibuat. Silakan coba lagi.')
        ->assertSessionHasInput('name', 'Outlet Baru');
});

test('outlet form input is sanitized too', function () {
    ($this->as)()->post(route('management.outlets.store'), [
        'name' => ' <b>Barber</b>   Baru ',
        'code' => ' new 01 ',
        'email' => ' Info@Barber.COM ',
    ])->assertSessionHasNoErrors();

    expect(Outlet::where('code', 'NEW01')->sole())
        ->name->toBe('Barber Baru')
        ->email->toBe('info@barber.com');
});
