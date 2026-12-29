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
    $this->travelTo('2026-12-15 05:00:00');

    $this->cashier = User::factory()->create();
    $this->outlet = outletWith($this->cashier, OutletRole::Cashier);
    $in = ['outlet_id' => $this->outlet->id];
    $this->cut = Service::factory()->create([...$in, 'name' => 'Undercut', 'price' => 40000]);
    $this->barber = Barber::factory()->create([...$in, 'name' => 'Andi']);
    $this->cash = PaymentMethod::factory()->create($in);
    $this->customer = Customer::factory()->create($in);

    $this->visit = function (string $paidAt, ?Customer $customer = null): Transaction {
        $id = actingInOutlet($this->cashier, $this->outlet)->postJson(route('pos.api.transactions.store'), [
            'uuid' => (string) Str::uuid(),
            'customer_id' => ($customer ?? $this->customer)->id,
            'items' => [['type' => 'service', 'id' => $this->cut->id, 'quantity' => 1, 'barber_id' => $this->barber->id]],
            'payments' => [['payment_method_id' => $this->cash->id, 'amount' => 40000]],
        ])->assertCreated()->json('data.id');

        return tap(Transaction::withoutGlobalScopes()->findOrFail($id), fn (Transaction $t) => $t->forceFill(['paid_at' => $paidAt])->save());
    };
    $this->history = fn (array $query = []) => actingInOutlet($this->cashier, $this->outlet)->getJson(route('customers.history', ['customer' => $this->customer, ...$query]));
});

test('customer history shows visits, spending and last visit without counting voided sales', function () {
    ($this->visit)('2026-12-01 05:00:00');
    ($this->visit)('2026-12-10 05:00:00');
    $voided = ($this->visit)('2026-12-12 05:00:00');
    $voided->forceFill(['voided_at' => now()])->save();
    ($this->visit)('2026-12-14 05:00:00', Customer::factory()->create(['outlet_id' => $this->outlet->id]));

    ($this->history)()->assertOk()
        ->assertJsonPath('data.summary.visits', 2)
        ->assertJsonPath('data.summary.spent', 80000)
        ->assertJsonPath('data.summary.last_visit', '2026-12-10T05:00:00+00:00')
        ->assertJsonCount(3, 'data.transactions')
        ->assertJsonPath('data.transactions.0.id', $voided->id)
        ->assertJsonPath('data.transactions.0.voided', true)
        ->assertJsonPath('data.transactions.1.items', ['Undercut'])
        ->assertJsonPath('data.transactions.1.barbers', ['Andi'])
        ->assertJsonPath('data.next_page', null);
});

test('customer history is loaded page by page', function () {
    foreach (range(1, 11) as $day) {
        ($this->visit)(sprintf('2026-12-%02d 05:00:00', $day));
    }

    ($this->history)()->assertJsonCount(10, 'data.transactions')->assertJsonPath('data.next_page', 2)->assertJsonPath('data.summary.visits', 11);
    ($this->history)(['page' => 2])->assertJsonCount(1, 'data.transactions')->assertJsonPath('data.next_page', null);
});

test('a customer without transactions has an empty history', function () {
    ($this->history)()->assertOk()
        ->assertJsonPath('data.summary', ['visits' => 0, 'spent' => 0, 'last_visit' => null])
        ->assertJsonPath('data.transactions', []);
});

test('a deleted customer history stays readable, but another outlet cannot open it', function () {
    ($this->visit)('2026-12-01 05:00:00');
    $this->customer->delete();
    ($this->history)()->assertOk()->assertJsonPath('data.summary.visits', 1);

    $other = User::factory()->create();
    actingInOutlet($other, outletWith($other))->getJson(route('customers.history', $this->customer))->assertNotFound();
});
