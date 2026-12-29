<?php

use App\Enums\OutletRole;
use App\Models\Barber;
use App\Models\Customer;
use App\Models\PaymentMethod;
use App\Models\Service;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->cashier = User::factory()->create();
    $this->outlet = outletWith($this->cashier, OutletRole::Cashier, ['name' => 'Barber <Jaya>']);
    $in = ['outlet_id' => $this->outlet->id];
    $cut = Service::factory()->create([...$in, 'name' => 'Undercut', 'price' => 85000]);
    $barber = Barber::factory()->create([...$in, 'name' => 'Andi']);
    $qris = PaymentMethod::factory()->qris()->create([...$in, 'name' => 'QRIS']);
    $customer = Customer::factory()->create([...$in, 'name' => 'Rudi', 'phone' => '081234567890']);

    $this->receipt = actingInOutlet($this->cashier, $this->outlet)->postJson(route('pos.api.transactions.store'), [
        'uuid' => (string) Str::uuid(),
        'customer_id' => $customer->id,
        'items' => [['type' => 'service', 'id' => $cut->id, 'quantity' => 1, 'barber_id' => $barber->id]],
        'payments' => [['payment_method_id' => $qris->id, 'amount' => 85000, 'reference' => 'REF-RAHASIA']],
        'notes' => 'Catatan internal',
    ])->assertCreated()->json('data');

    // Pelanggan membuka link tanpa login.
    auth()->logout();
    session()->flush();
});

test('a customer opens the receipt link without logging in', function () {
    expect($this->receipt['customer_phone'])->toBe('081234567890');

    $this->get($this->receipt['share_url'])->assertOk()
        ->assertHeader('X-Robots-Tag', 'noindex, nofollow')
        ->assertSee('Barber <Jaya>')
        ->assertSee($this->receipt['number'])
        ->assertSee('Undercut')->assertSee('Kapster Andi')->assertSee('Rp 85.000')->assertSee('QRIS')
        ->assertDontSee('BATAL');
    $this->assertGuest();
});

test('the public receipt hides the phone number, payment reference and notes', function () {
    $this->get($this->receipt['share_url'])->assertOk()
        ->assertDontSee('081234567890')->assertDontSee('REF-RAHASIA')->assertDontSee('Catatan internal');
});

test('a voided receipt is marked, without the internal reason', function () {
    Transaction::withoutGlobalScopes()->whereKey($this->receipt['id'])->update(['voided_at' => now(), 'void_reason' => 'Kasir salah input']);

    $this->get($this->receipt['share_url'])->assertOk()->assertSee('BATAL')->assertDontSee('Kasir salah input');
});

test('a receipt cannot be opened with a guessed code, number or uuid', function (string $key) {
    $code = $key === 'random' ? Str::random(20) : $this->receipt[$key];

    $this->get("/s/{$code}")->assertNotFound()->assertDontSee('Undercut');
})->with(['random', 'id', 'number', 'uuid']);

test('each transaction has its own link and reopening it gives the same one', function () {
    $transaction = Transaction::withoutGlobalScopes()->findOrFail($this->receipt['id']);

    actingInOutlet($this->cashier, $this->outlet)->getJson(route('transactions.show', $transaction))->assertOk()
        ->assertJsonPath('data.share_url', $this->receipt['share_url']);
    expect($transaction->share_token)->toHaveLength(20);
});
