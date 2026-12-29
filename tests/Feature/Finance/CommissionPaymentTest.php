<?php

use App\Enums\OutletRole;
use App\Models\BankAccount;
use App\Models\Barber;
use App\Models\CommissionPayment;
use App\Models\PaymentMethod;
use App\Models\Service;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    // Siang WIB, supaya "hari ini" tidak tergantung jam test dijalankan.
    $this->travelTo('2026-12-15 05:00:00');

    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner, OutletRole::Owner, ['code' => 'KRA001']);
    $in = ['outlet_id' => $this->outlet->id];
    $this->cut = Service::factory()->create([...$in, 'price' => 40000]);
    $this->andi = Barber::factory()->create([...$in, 'name' => 'Andi', 'commission_percent' => 40]);
    $this->budi = Barber::factory()->create([...$in, 'name' => 'Budi', 'commission_percent' => 50]);
    $this->cash = PaymentMethod::factory()->create([...$in, 'name' => 'Tunai']);
    $this->bank = BankAccount::factory()->create([...$in, 'bank_name' => 'BCA', 'account_number' => '1234567890']);
    $this->kas = BankAccount::factory()->create([...$in, 'type' => 'cash', 'bank_name' => 'Kas', 'account_number' => null, 'account_holder' => null]);

    $this->as = fn () => actingInOutlet($this->owner, $this->outlet);

    // Satu potong rambut Rp40.000 pada tanggal lokal tertentu: komisi Andi 16.000, Budi 20.000.
    $this->cutOn = function (string $date, ?Barber $barber = null): Transaction {
        $uuid = (string) Str::uuid();
        ($this->as)()->postJson(route('pos.api.transactions.store'), [
            'uuid' => $uuid,
            'items' => [['type' => 'service', 'id' => $this->cut->id, 'quantity' => 1, 'barber_id' => ($barber ?? $this->andi)->id]],
            'payments' => [['payment_method_id' => $this->cash->id, 'amount' => 40000]],
        ])->assertCreated();
        $sale = Transaction::withoutGlobalScopes()->where('uuid', $uuid)->firstOrFail();
        $sale->forceFill(['paid_at' => "{$date} 05:00:00"])->save();

        return $sale;
    };
    $this->pay = fn (string $from, string $to, int $amount, array $extra = []) => ($this->as)()->postJson(route('commissions.pay', $this->andi), [
        'from' => $from, 'to' => $to, 'amount' => $amount, 'paid_on' => '2026-12-15', 'bank_account_id' => $this->bank->id, ...$extra,
    ]);
    $this->due = fn (string $from, string $to) => ($this->as)()->getJson(route('commissions.show', ['barber' => $this->andi, 'from' => $from, 'to' => $to]))->assertOk();
    $this->voidSale = fn (Transaction $sale) => ($this->as)()->postJson(route('transactions.void', $sale), ['reason' => 'Salah input'])->assertOk();
});

test('unpaid commission is listed per barber for the chosen period, with older amounts shown separately', function () {
    ($this->cutOn)('2026-11-30');
    ($this->cutOn)('2026-12-01');
    ($this->cutOn)('2026-12-07');
    ($this->cutOn)('2026-12-08');
    ($this->cutOn)('2026-12-03', $this->budi);

    ($this->as)()->get(route('commissions.index', ['from' => '2026-12-01', 'to' => '2026-12-07']))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Commissions/Index')->has('rows', 2)
            ->where('rows.0.barber', 'Andi')->where('rows.0.total', 32000)->where('rows.0.services', 2)
            ->where('rows.0.older', 16000)->where('rows.0.older_from', '2026-11-30')
            ->where('rows.1.barber', 'Budi')->where('rows.1.total', 20000)->where('rows.1.older', 0));
});

test('the breakdown links each commission line to its receipt', function () {
    $sale = ($this->cutOn)('2026-12-01');

    ($this->due)('2026-12-01', '2026-12-07')->assertJsonCount(1, 'data.lines')
        ->assertJsonPath('data.lines.0.transaction_id', $sale->id)
        ->assertJsonPath('data.lines.0.number', $sale->number)
        ->assertJsonPath('data.lines.0.net_total', 40000)
        ->assertJsonPath('data.lines.0.percent', 40);
});

test('the period uses the outlet timezone, not UTC', function () {
    // 30 Nov 18:00 UTC = 1 Des 01:00 WIB.
    ($this->cutOn)('2026-12-01')->forceFill(['paid_at' => '2026-11-30 18:00:00'])->save();

    ($this->due)('2026-12-01', '2026-12-01')->assertJsonPath('data.total', 16000);
});

test('paying from a bank account settles the period and appears in the history', function () {
    ($this->cutOn)('2026-12-01');
    ($this->cutOn)('2026-12-10');

    ($this->pay)('2026-12-01', '2026-12-07', 16000, ['notes' => 'Transfer <b>minggu</b> 1'])->assertCreated();

    ($this->pay)('2026-12-01', '2026-12-07', 16000)->assertUnprocessable()->assertJsonValidationErrors('amount');
    ($this->due)('2026-12-08', '2026-12-15')->assertJsonPath('data.total', 16000);
    ($this->as)()->get(route('commissions.payments.index', ['from' => '2026-12-15', 'to' => '2026-12-15']))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Commissions/Payments')->has('items.data', 1)
            ->where('items.data.0.amount', 16000)->where('items.data.0.barber', 'Andi')
            ->where('items.data.0.source', 'BCA 1234567890')->where('items.data.0.notes', 'Transfer minggu 1'));
});

test('payment is rejected when the amount on screen is no longer right', function () {
    ($this->cutOn)('2026-12-01');
    ($this->cutOn)('2026-12-02');

    ($this->pay)('2026-12-01', '2026-12-07', 16000)->assertUnprocessable()->assertJsonValidationErrors('amount');

    expect(CommissionPayment::withoutGlobalScopes()->count())->toBe(0);
});

test('payment is rejected for invalid input', function (array $input, string $field) {
    ($this->cutOn)('2026-12-01');

    ($this->pay)('2026-12-01', '2026-12-07', 16000, $input)->assertUnprocessable()->assertJsonValidationErrors($field);
})->with([
    'reversed period' => [['from' => '2026-12-08'], 'to'],
    'future period' => [['to' => '2026-12-16'], 'to'],
    'future payment date' => [['paid_on' => '2026-12-16'], 'paid_on'],
    'no account' => [['bank_account_id' => null], 'bank_account_id'],
]);

test('paying from cash reduces the drawer and needs an open cash session', function () {
    ($this->cutOn)('2026-12-01');
    ($this->pay)('2026-12-01', '2026-12-07', 16000, ['bank_account_id' => $this->kas->id])->assertUnprocessable()->assertJsonValidationErrors('bank_account_id');

    ($this->as)()->postJson(route('cash.open'), ['opening_cash' => 500000])->assertCreated();
    ($this->pay)('2026-12-01', '2026-12-07', 16000, ['bank_account_id' => $this->kas->id])->assertCreated();

    ($this->as)()->postJson(route('cash.close'), ['counted_cash' => 484000])->assertOk()
        ->assertJsonPath('data.summary.commissions', 16000)
        ->assertJsonPath('data.difference', 0);
});

test('a cash payment cancelled in a later session returns to the drawer', function () {
    ($this->cutOn)('2026-12-01');
    ($this->as)()->postJson(route('cash.open'), ['opening_cash' => 500000])->assertCreated();
    ($this->pay)('2026-12-01', '2026-12-07', 16000, ['bank_account_id' => $this->kas->id])->assertCreated();
    $this->travel(1)->minutes();
    ($this->as)()->postJson(route('cash.close'), ['counted_cash' => 484000])->assertOk();
    $this->travel(1)->minutes();
    ($this->as)()->postJson(route('cash.open'), ['opening_cash' => 484000])->assertCreated();

    $payment = CommissionPayment::withoutGlobalScopes()->sole();
    ($this->as)()->postJson(route('commissions.payments.void', $payment), ['reason' => 'Salah periode'])->assertOk();

    ($this->as)()->postJson(route('cash.close'), ['counted_cash' => 500000])->assertOk()
        ->assertJsonPath('data.summary.commission_refunds', 16000)
        ->assertJsonPath('data.difference', 0);
});

test('paying commission does not change net profit', function () {
    ($this->cutOn)('2026-12-01');
    $profit = fn () => ($this->as)()->get(route('reports.index', ['tab' => 'profit', 'from' => '2026-12-01', 'to' => '2026-12-15']))->assertOk()->inertiaProps('data');
    $before = $profit();

    ($this->pay)('2026-12-01', '2026-12-07', 16000)->assertCreated();

    expect($profit())->toBe($before)->and($before['net_profit'])->toBe(24000);
});

test('cancelling a payment needs a reason, happens once, and makes the commission unpaid again', function () {
    ($this->cutOn)('2026-12-01');
    ($this->pay)('2026-12-01', '2026-12-07', 16000)->assertCreated();
    $payment = CommissionPayment::withoutGlobalScopes()->sole();
    $void = fn (string $reason) => ($this->as)()->postJson(route('commissions.payments.void', $payment), ['reason' => $reason]);

    $void('')->assertUnprocessable()->assertJsonValidationErrors('reason');
    $void('Transfer gagal')->assertOk()->assertJsonPath('data.voided', true)->assertJsonPath('data.void_reason', 'Transfer gagal');
    $void('Transfer gagal')->assertConflict();

    ($this->due)('2026-12-01', '2026-12-07')->assertJsonPath('data.total', 16000);
    ($this->pay)('2026-12-01', '2026-12-07', 16000)->assertCreated();
});

test('a sale voided after its commission was paid is deducted from the next payment', function () {
    $sale = ($this->cutOn)('2026-12-01');
    ($this->pay)('2026-12-01', '2026-12-07', 16000)->assertCreated();
    ($this->voidSale)($sale);

    // Belum ada komisi baru: potongan menunggu, tidak bisa dibayar.
    ($this->due)('2026-12-08', '2026-12-14')->assertJsonPath('data.total', -16000);
    ($this->pay)('2026-12-08', '2026-12-14', 16000)->assertUnprocessable()->assertJsonValidationErrors('amount');

    ($this->cutOn)('2026-12-09');
    ($this->cutOn)('2026-12-10');
    ($this->due)('2026-12-08', '2026-12-14')->assertJsonPath('data.period', 32000)->assertJsonPath('data.correction', -16000);
    ($this->pay)('2026-12-08', '2026-12-14', 16000)->assertCreated();

    // Potongan hanya sekali.
    ($this->due)('2026-12-08', '2026-12-14')->assertJsonPath('data', null);
});

test('a sale that arrives after its period was paid is added to the next payment', function () {
    ($this->cutOn)('2026-12-01');
    ($this->pay)('2026-12-01', '2026-12-07', 16000)->assertCreated();
    ($this->cutOn)('2026-12-05');
    ($this->cutOn)('2026-12-09');

    ($this->due)('2026-12-08', '2026-12-14')
        ->assertJsonPath('data.period', 16000)->assertJsonPath('data.correction', 16000)->assertJsonPath('data.older', 0);
    ($this->pay)('2026-12-08', '2026-12-14', 32000)->assertCreated();

    $payment = CommissionPayment::withoutGlobalScopes()->latest('id')->first();
    ($this->as)()->getJson(route('commissions.payments.show', $payment))->assertOk()
        ->assertJsonPath('data.lines.0.kind', 'correction')->assertJsonPath('data.lines.1.kind', 'period');
});

test('cancelling the original payment after the deduction was settled gives the deduction back', function () {
    $sale = ($this->cutOn)('2026-12-01');
    ($this->pay)('2026-12-01', '2026-12-07', 16000)->assertCreated();
    $first = CommissionPayment::withoutGlobalScopes()->sole();
    ($this->voidSale)($sale);
    ($this->cutOn)('2026-12-09');
    ($this->cutOn)('2026-12-10');
    ($this->pay)('2026-12-08', '2026-12-14', 16000)->assertCreated();

    ($this->as)()->postJson(route('commissions.payments.void', $first), ['reason' => 'Transfer gagal'])->assertOk();

    ($this->due)('2026-12-15', '2026-12-15')->assertJsonPath('data.correction', 16000);
});

test('a deleted barber can still be paid', function () {
    ($this->cutOn)('2026-12-01');
    $this->andi->delete();

    ($this->pay)('2026-12-01', '2026-12-07', 16000)->assertCreated();
});

test('commission data of another outlet is not reachable', function () {
    ($this->cutOn)('2026-12-01');
    ($this->pay)('2026-12-01', '2026-12-07', 16000)->assertCreated();
    ($this->cutOn)('2026-12-02');
    $payment = CommissionPayment::withoutGlobalScopes()->sole();

    $other = User::factory()->create();
    $otherOutlet = outletWith($other);
    $as = fn () => actingInOutlet($other, $otherOutlet);

    $as()->get(route('commissions.index', ['from' => '2026-12-01', 'to' => '2026-12-07']))->assertInertia(fn (Assert $page) => $page->has('rows', 0));
    $as()->get(route('commissions.payments.index'))->assertInertia(fn (Assert $page) => $page->has('items.data', 0));
    $as()->getJson(route('commissions.show', $this->andi))->assertNotFound();
    $as()->postJson(route('commissions.pay', $this->andi), [])->assertNotFound();
    $as()->getJson(route('commissions.payments.show', $payment))->assertNotFound();
    $as()->postJson(route('commissions.payments.void', $payment), ['reason' => 'Bukan punya saya'])->assertNotFound();
});

test('admin can open commissions but the cashier cannot', function () {
    $member = function (OutletRole $role): User {
        $user = User::factory()->create();
        $this->outlet->users()->attach($user, ['role' => $role->value, 'is_active' => true]);

        return $user;
    };

    actingInOutlet($member(OutletRole::Admin), $this->outlet)->get(route('commissions.index'))->assertOk();
    $cashier = $member(OutletRole::Cashier);
    actingInOutlet($cashier, $this->outlet)->get(route('commissions.index'))->assertForbidden();
    actingInOutlet($cashier, $this->outlet)->postJson(route('commissions.pay', $this->andi), [])->assertForbidden();
});
