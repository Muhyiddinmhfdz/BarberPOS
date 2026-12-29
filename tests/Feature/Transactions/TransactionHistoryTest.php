<?php

use App\Enums\OutletRole;
use App\Models\Barber;
use App\Models\PaymentMethod;
use App\Models\Service;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner, OutletRole::Owner, ['code' => 'KRA001']);
    $this->other = outletWith($this->owner, OutletRole::Owner, ['code' => 'SLO001']);
    $this->admin = User::factory()->create();
    $this->cashier = User::factory()->create();
    $this->outlet->users()->attach($this->admin, ['role' => OutletRole::Admin->value, 'is_active' => true]);
    $this->outlet->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);

    $in = ['outlet_id' => $this->outlet->id];
    $this->haircut = Service::factory()->create([...$in, 'name' => 'Skin Fade', 'price' => 45000]);
    $this->andi = Barber::factory()->create([...$in, 'name' => 'Andi']);
    $this->bagus = Barber::factory()->create([...$in, 'name' => 'Bagus']);
    $this->cash = PaymentMethod::factory()->create([...$in, 'name' => 'Tunai']);
    $this->qris = PaymentMethod::factory()->qris()->create([...$in, 'name' => 'QRIS']);

    // Buat transaksi lewat endpoint POS (alur asli).
    $this->sell = function (array $o = []) {
        $res = actingInOutlet($o['by'] ?? $this->cashier, $this->outlet)->postJson(route('pos.api.transactions.store'), [
            'uuid' => (string) Str::uuid(),
            'customer_id' => $o['customer_id'] ?? null,
            'items' => [['type' => 'service', 'id' => $this->haircut->id, 'quantity' => $o['qty'] ?? 1, 'barber_id' => ($o['barber'] ?? $this->andi)->id]],
            'payments' => [['payment_method_id' => ($o['method'] ?? $this->cash)->id, 'amount' => 45000 * ($o['qty'] ?? 1)]],
        ])->assertCreated();

        return Transaction::withoutGlobalScopes()->find($res->json('data.id'));
    };
});

test('history lists only this outlet, newest first, with stats', function () {
    $first = ($this->sell)();
    $second = ($this->sell)(['qty' => 2, 'barber' => $this->bagus, 'method' => $this->qris]);
    Transaction::withoutGlobalScopes()->whereKey($first->id)->update(['paid_at' => now()->subHour()]);

    // Outlet lain tidak melihat transaksi outlet ini.
    actingInOutlet($this->owner, $this->other)->get(route('transactions.index'))
        ->assertInertia(fn (Assert $p) => $p->has('items.data', 0)->where('stats.0.value', '0'));

    actingInOutlet($this->cashier, $this->outlet)
        ->get(route('transactions.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p
            ->component('Transactions/Index')
            ->has('items.data', 2)
            ->where('items.data.0.number', $second->number)
            ->where('items.data.0.barbers', ['Bagus'])
            ->where('items.data.0.methods', ['QRIS'])
            ->where('items.data.0.items', ['Skin Fade ×2'])
            ->where('stats.0.value', '2')
            // Omzet & rata-rata hanya untuk yang boleh melihat laporan.
            ->has('stats', 2)
            ->where('stats.1.label', 'Batal (void)')
            ->where('canVoid', false));

    actingInOutlet($this->admin, $this->outlet)->get(route('transactions.index'))
        ->assertInertia(fn (Assert $p) => $p->has('stats', 4)->where('stats.1.value', 'Rp 135.000'));
});

test('history filters by status, date, kapster, method and search', function () {
    $a = ($this->sell)();
    $b = ($this->sell)(['barber' => $this->bagus, 'method' => $this->qris]);
    Transaction::withoutGlobalScopes()->whereKey($a->id)->update(['paid_at' => now()->subDays(3), 'voided_at' => now(), 'void_reason' => 'tes']);

    $numbers = fn (array $query) => collect(actingInOutlet($this->owner, $this->outlet)->get(route('transactions.index', $query))
        ->assertOk()->inertiaProps('items.data'))->pluck('number')->all();

    $today = now(config('pos.timezone'))->toDateString();
    expect($numbers(['status' => 'void']))->toBe([$a->number])
        ->and($numbers(['status' => 'paid']))->toBe([$b->number])
        ->and($numbers(['from' => $today, 'to' => $today]))->toBe([$b->number])
        ->and($numbers(['barber' => $this->andi->id]))->toBe([$a->number])
        ->and($numbers(['method' => $this->qris->id]))->toBe([$b->number])
        ->and($numbers(['search' => substr($b->number, -4)]))->toContain($b->number)
        ->and($numbers(['from' => 'bukan-tanggal', 'sort' => 'outlet_id; drop']))->toHaveCount(2);
});

test('detail returns the receipt and whether it can be voided', function () {
    $trx = ($this->sell)();

    actingInOutlet($this->cashier, $this->outlet)->getJson(route('transactions.show', $trx))
        ->assertOk()
        ->assertJsonPath('data.number', $trx->number)
        ->assertJsonPath('data.items.0.barber', 'Andi')
        ->assertJsonPath('data.voided', false)
        ->assertJsonPath('data.void_block', 'Hanya owner atau admin yang bisa membatalkan transaksi.');

    actingInOutlet($this->admin, $this->outlet)->getJson(route('transactions.show', $trx))->assertJsonPath('data.void_block', null);

    // Transaksi outlet lain tidak bisa dibuka walau ID-nya ditebak.
    actingInOutlet($this->owner, $this->other)->getJson(route('transactions.show', $trx))->assertNotFound();
});

test('admin voids a transaction from today with a sanitized reason; it cannot be voided twice', function () {
    $trx = ($this->sell)();

    actingInOutlet($this->cashier, $this->outlet)->postJson(route('transactions.void', $trx), ['reason' => 'Salah input item'])->assertForbidden();
    actingInOutlet($this->admin, $this->outlet)->postJson(route('transactions.void', $trx), ['reason' => '  <b>ok</b> '])
        ->assertUnprocessable()->assertJsonValidationErrors('reason');

    actingInOutlet($this->admin, $this->outlet)->postJson(route('transactions.void', $trx), ['reason' => ' <script>x</script>Salah input item '])
        ->assertOk()
        ->assertJsonPath('data.voided', true)
        ->assertJsonPath('data.void_reason', 'xSalah input item')
        ->assertJsonPath('data.voided_by', $this->admin->name);

    expect($trx->fresh()->voided_at)->not->toBeNull()
        ->and($trx->fresh()->voided_by)->toBe($this->admin->id)
        ->and(Transaction::withoutGlobalScopes()->count())->toBe(1); // tidak dihapus

    actingInOutlet($this->owner, $this->outlet)->postJson(route('transactions.void', $trx), ['reason' => 'Dobel batal'])
        ->assertStatus(409);

    actingInOutlet($this->owner, $this->outlet)->get(route('transactions.index'))
        ->assertInertia(fn (Assert $p) => $p->where('stats.0.value', '0')->where('stats.1.value', 'Rp 0')->where('stats.3.value', '1')->where('voidedCount', 1));
});

test('admin can only void today, owner can void older transactions', function () {
    $trx = ($this->sell)();
    Transaction::withoutGlobalScopes()->whereKey($trx->id)->update(['paid_at' => now(config('pos.timezone'))->subDay()->startOfDay()->addHours(10)->utc()]);

    actingInOutlet($this->admin, $this->outlet)->postJson(route('transactions.void', $trx), ['reason' => 'Salah input item'])
        ->assertForbidden()
        ->assertJsonPath('message', fn ($m) => str_contains($m, 'hari ini'));

    actingInOutlet($this->owner, $this->outlet)->postJson(route('transactions.void', $trx), ['reason' => 'Salah input item'])->assertOk();
});

test('voiding a transaction of another outlet is not possible', function () {
    $trx = ($this->sell)();

    actingInOutlet($this->owner, $this->other)->postJson(route('transactions.void', $trx), ['reason' => 'Salah input item'])->assertNotFound();
    expect($trx->fresh()->voided_at)->toBeNull();
});
