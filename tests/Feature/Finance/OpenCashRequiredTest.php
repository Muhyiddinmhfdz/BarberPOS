<?php

use App\Enums\OutletRole;
use App\Models\CashSession;
use App\Models\PaymentMethod;
use App\Models\Service;
use App\Models\User;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    // Outlet yang belum pernah menyimpan setting: aturan default berlaku.
    $this->outlet = outletWith($this->owner, OutletRole::Owner, ['settings' => null]);
    $this->cashier = User::factory()->create();
    $this->outlet->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);

    $cut = Service::factory()->create(['outlet_id' => $this->outlet->id, 'price' => 40000]);
    $cash = PaymentMethod::factory()->create(['outlet_id' => $this->outlet->id]);
    $this->pay = fn () => actingInOutlet($this->cashier, $this->outlet)->postJson(route('pos.api.transactions.store'), [
        'uuid' => (string) Str::uuid(),
        'items' => [['type' => 'service', 'id' => $cut->id, 'quantity' => 1]],
        'payments' => [['payment_method_id' => $cash->id, 'amount' => 40000]],
    ]);
    $this->open = fn (array $data = ['opening_cash' => 100000]) => actingInOutlet($this->cashier, $this->outlet)->postJson(route('cash.open'), $data);
    $this->dashboardAsks = fn (User $user, bool $expected) => actingInOutlet($user, $this->outlet)->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p->where('cash.open', false)->where('cash.must_open', $expected));
});

test('payment is rejected by default until the opening cash is entered', function () {
    actingInOutlet($this->cashier, $this->outlet)->getJson(route('pos.api.bootstrap'))
        ->assertJsonPath('rules.require_cash_session', true)
        ->assertJsonPath('cash_session.open', false);

    ($this->pay)()->assertUnprocessable()->assertJsonValidationErrors('cash_session');
    $this->assertDatabaseCount('transactions', 0);

    ($this->open)()->assertCreated();
    ($this->pay)()->assertCreated();
});

test('opening cash is mandatory but may be zero', function () {
    ($this->open)([])->assertUnprocessable()->assertJsonValidationErrors('opening_cash');
    ($this->open)(['opening_cash' => 0])->assertCreated();
    ($this->pay)()->assertCreated();
});

test('the dashboard asks the cashier, not the owner, for the opening cash', function () {
    ($this->dashboardAsks)($this->cashier, true);
    ($this->dashboardAsks)($this->owner, false);

    ($this->open)()->assertCreated();
    actingInOutlet($this->cashier, $this->outlet)->get(route('dashboard'))
        ->assertInertia(fn (Assert $p) => $p->where('cash.open', true)->missing('cash.must_open'));
});

test('a cashier who closed the cash today is not asked again until the next day, the next shift is', function () {
    $this->travelTo(now(config('pos.timezone'))->setTime(21, 0));
    ($this->open)()->assertCreated();
    $session = CashSession::withoutGlobalScopes()->firstOrFail();
    $session->forceFill(['closed_at' => now(), 'closed_by' => $this->cashier->id])->save();

    $nextShift = User::factory()->create();
    $this->outlet->users()->attach($nextShift, ['role' => OutletRole::Cashier->value, 'is_active' => true]);

    ($this->dashboardAsks)($this->cashier, false);
    ($this->dashboardAsks)($nextShift, true);
    ($this->pay)()->assertUnprocessable()->assertJsonValidationErrors('cash_session');

    $this->travel(4)->hours(); // lewat tengah malam WIB
    ($this->dashboardAsks)($this->cashier, true);
});

test('the owner can turn the rule off', function () {
    $this->outlet->forceFill(['settings' => ['require_cash_session' => false]])->save();

    ($this->dashboardAsks)($this->cashier, false);
    ($this->pay)()->assertCreated();
});
