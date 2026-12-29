<?php

use App\Enums\OutletRole;
use App\Models\PaymentMethod;
use App\Models\Service;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner, OutletRole::Owner, ['code' => 'KRA001', 'name' => 'Barber Lama']);
    $this->admin = User::factory()->create();
    $this->outlet->users()->attach($this->admin, ['role' => OutletRole::Admin->value, 'is_active' => true]);
    $this->valid = [
        'name' => ' <b>Barber</b> Karanganyar ', 'address' => "Jl. Lawu 1\nKaranganyar", 'phone' => '0271-123456', 'email' => '',
        'receipt_header' => "Gentlemen's Barbershop", 'receipt_footer' => "Terima kasih\nIG @barber", 'show_logo' => true,
        'require_cash_session' => true, 'allow_negative_stock' => false, 'commission_base' => 'gross',
    ];
});

test('owner updates outlet identity and settings; admin cannot', function () {
    actingInOutlet($this->owner, $this->outlet)->putJson(route('settings.update'), $this->valid)->assertOk()
        ->assertJsonPath('data.name', 'Barber Karanganyar')
        ->assertJsonPath('data.code', 'KRA001')
        ->assertJsonPath('data.require_cash_session', true)
        ->assertJsonPath('data.commission_base', 'gross');

    $this->outlet->refresh();
    expect($this->outlet->setting('allow_negative_stock'))->toBeFalse()
        ->and($this->outlet->setting('receipt_footer'))->toBe("Terima kasih\nIG @barber");

    actingInOutlet($this->admin, $this->outlet)->putJson(route('settings.update'), $this->valid)->assertForbidden();
    actingInOutlet($this->admin, $this->outlet)->get(route('settings.edit'))->assertForbidden();
});

test('settings are validated', function () {
    actingInOutlet($this->owner, $this->outlet)->putJson(route('settings.update'), [...$this->valid, 'name' => '', 'commission_base' => 'x', 'phone' => 'abc'])
        ->assertUnprocessable()->assertJsonValidationErrors(['name', 'commission_base', 'phone']);
});

test('logo upload replaces the old file and appears on the receipt', function () {
    Storage::fake('public');

    actingInOutlet($this->owner, $this->outlet)->post(route('settings.logo'), ['logo' => UploadedFile::fake()->image('a.png', 200, 200)], ['Accept' => 'application/json'])->assertOk();
    $first = $this->outlet->refresh()->logo_path;
    actingInOutlet($this->owner, $this->outlet)->post(route('settings.logo'), ['logo' => UploadedFile::fake()->image('b.png', 200, 200)], ['Accept' => 'application/json'])->assertOk();
    Storage::disk('public')->assertMissing($first);
    Storage::disk('public')->assertExists($this->outlet->refresh()->logo_path);

    actingInOutlet($this->owner, $this->outlet)->post(route('settings.logo'), ['logo' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')], ['Accept' => 'application/json'])
        ->assertUnprocessable();

    actingInOutlet($this->owner, $this->outlet)->putJson(route('settings.update'), $this->valid)->assertOk();
    $service = Service::factory()->create(['outlet_id' => $this->outlet->id, 'price' => 40000]);
    $cash = PaymentMethod::factory()->create(['outlet_id' => $this->outlet->id]);
    actingInOutlet($this->owner, $this->outlet)->postJson(route('cash.open'), ['opening_cash' => 0])->assertCreated();

    actingInOutlet($this->owner, $this->outlet)->postJson(route('pos.api.transactions.store'), [
        'uuid' => (string) Str::uuid(),
        'items' => [['type' => 'service', 'id' => $service->id, 'quantity' => 1]],
        'payments' => [['payment_method_id' => $cash->id, 'amount' => 40000]],
    ])->assertCreated()
        ->assertJsonPath('data.outlet.header', "Gentlemen's Barbershop")
        ->assertJsonPath('data.footer', "Terima kasih\nIG @barber")
        ->assertJsonPath('data.outlet.logo_url', fn ($url) => str_contains($url, 'storage/logos/'));

    actingInOutlet($this->owner, $this->outlet)->deleteJson(route('settings.logo.destroy'))->assertOk();
    expect($this->outlet->refresh()->logo_path)->toBeNull();
});

test('an emptied receipt footer stays empty, an untouched one uses the default', function () {
    expect($this->outlet->setting('receipt_footer'))->toBe('Terima kasih atas kunjungan Anda');

    actingInOutlet($this->owner, $this->outlet)->putJson(route('settings.update'), [...$this->valid, 'receipt_footer' => ''])->assertOk();

    expect($this->outlet->refresh()->setting('receipt_footer'))->toBeNull();
});
