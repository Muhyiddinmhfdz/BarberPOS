<?php

use App\Enums\OutletRole;
use App\Models\BankAccount;
use App\Models\Barber;
use App\Models\ExpenseCategory;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Service;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->outlet = outletWith($this->owner, OutletRole::Owner, ['code' => 'KRA001']);
    $this->admin = User::factory()->create();
    $this->outlet->users()->attach($this->admin, ['role' => OutletRole::Admin->value, 'is_active' => true]);
    $this->cashier = User::factory()->create();
    $this->outlet->users()->attach($this->cashier, ['role' => OutletRole::Cashier->value, 'is_active' => true]);

    $in = ['outlet_id' => $this->outlet->id];
    $this->pomade = Product::factory()->create([...$in, 'name' => 'Pomade', 'price' => 50000, 'cost' => 20000, 'stock' => 10]);
    $this->cut = Service::factory()->create([...$in, 'name' => 'Undercut', 'price' => 40000]);
    $this->andi = Barber::factory()->create([...$in, 'name' => 'Andi', 'commission_percent' => 40]);
    $this->cash = PaymentMethod::factory()->create([...$in, 'name' => 'Tunai']);

    $this->sell = fn (array $items, int $pay, ?User $as = null) => actingInOutlet($as ?? $this->cashier, $this->outlet)->postJson(route('pos.api.transactions.store'), [
        'uuid' => (string) Str::uuid(), 'items' => $items, 'payments' => [['payment_method_id' => $this->cash->id, 'amount' => $pay]],
    ])->assertCreated();

    // Undercut (Andi) + 1 Pomade = 90.000, bayar 100.000 (kembali 10.000).
    ($this->sell)([
        ['type' => 'service', 'id' => $this->cut->id, 'quantity' => 1, 'barber_id' => $this->andi->id],
        ['type' => 'product', 'id' => $this->pomade->id, 'quantity' => 1],
    ], 100000);
});

test('summary, barbers, items and payments reports', function () {
    $get = fn (string $tab) => actingInOutlet($this->admin, $this->outlet)->get(route('reports.index', ['tab' => $tab]))->assertOk();

    $get('summary')->assertInertia(fn (Assert $p) => $p->component('Reports/Index')
        ->where('summary.totals.transactions', 1)
        ->where('summary.totals.total', 90000)
        ->where('summary.totals.services', 40000)
        ->where('summary.totals.products', 50000)
        ->where('filters.scope', 'outlet')
        ->where('canSensitive', false));

    $get('barbers')->assertInertia(fn (Assert $p) => $p->where('data.0.name', 'Andi')->where('data.0.revenue', 40000)->where('data.0.commission', 16000));
    $get('items')->assertInertia(fn (Assert $p) => $p->where('data.0.name', 'Pomade')->where('data.0.cost', 20000)->where('data.0.profit', 30000));
    $get('payments')->assertInertia(fn (Assert $p) => $p->where('data.0.name', 'Tunai')->where('data.0.amount', 90000));
});

test('voided transactions are excluded', function () {
    actingInOutlet($this->owner, $this->outlet)->postJson(route('transactions.void', Transaction::withoutGlobalScopes()->first()), ['reason' => 'Salah input'])->assertOk();

    actingInOutlet($this->owner, $this->outlet)->get(route('reports.index'))
        ->assertInertia(fn (Assert $p) => $p->where('summary.totals.transactions', 0)->where('summary.totals.total', 0));
});

test('profit report is owner only and subtracts cogs, commission and expenses', function () {
    $category = ExpenseCategory::factory()->create(['outlet_id' => $this->outlet->id, 'name' => 'Listrik']);
    actingInOutlet($this->owner, $this->outlet)->postJson(route('expenses.store'), [
        'spent_on' => now(config('pos.timezone'))->toDateString(), 'expense_category_id' => $category->id,
        'amount' => 10000, 'description' => 'Token', 'bank_account_id' => BankAccount::factory()->create(['outlet_id' => $this->outlet->id])->id,
    ])->assertCreated();

    actingInOutlet($this->admin, $this->outlet)->get(route('reports.index', ['tab' => 'profit']))->assertForbidden();
    actingInOutlet($this->admin, $this->outlet)->get(route('reports.export', ['tab' => 'profit']))->assertForbidden();

    // 90.000 - HPP 20.000 - komisi 16.000 - listrik 10.000 = 44.000
    actingInOutlet($this->owner, $this->outlet)->get(route('reports.index', ['tab' => 'profit']))
        ->assertInertia(fn (Assert $p) => $p->where('data.revenue', 90000)->where('data.cogs', 20000)->where('data.commission', 16000)
            ->where('data.expense_total', 10000)->where('data.net_profit', 44000));
});

test('combined report only for owner of several outlets', function () {
    $second = outletWith($this->owner, OutletRole::Owner, ['code' => 'SKA001']);
    $foreign = outletWith(User::factory()->create(), OutletRole::Owner, ['code' => 'XXX001']);
    $row = (array) DB::table('transactions')->first();
    DB::table('transactions')->insert([...Arr::except($row, ['id', 'share_token']), 'outlet_id' => $foreign->id, 'uuid' => (string) Str::uuid(), 'number' => 'X-1']);

    actingInOutlet($this->owner, $this->outlet)->get(route('reports.index', ['scope' => 'all']))
        ->assertInertia(fn (Assert $p) => $p->where('filters.scope', 'all')->has('ownedOutlets', 2)
            ->where('summary.totals.transactions', 1) // transaksi outlet orang lain tidak ikut
            ->has('data', 1));

    // Admin tidak bisa memakai scope=all.
    actingInOutlet($this->admin, $this->outlet)->get(route('reports.index', ['scope' => 'all']))
        ->assertInertia(fn (Assert $p) => $p->where('filters.scope', 'outlet')->has('ownedOutlets', 0));
    expect($second)->not->toBeNull();
});

test('reports are not available for cashier and export returns xlsx', function () {
    actingInOutlet($this->cashier, $this->outlet)->get(route('reports.index'))->assertForbidden();

    $res = actingInOutlet($this->owner, $this->outlet)->get(route('reports.export', ['tab' => 'barbers', 'from' => 'bukan-tanggal']));
    $res->assertOk()->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect($res->streamedContent())->toStartWith('PK');
});

test('dashboard shows today numbers, hiding revenue from cashier', function () {
    actingInOutlet($this->owner, $this->outlet)->get(route('dashboard'))->assertOk()
        ->assertInertia(fn (Assert $p) => $p->component('Dashboard')
            ->where('kpi.today.total', 90000)->where('kpi.today.transactions', 1)
            ->has('chart', 7)->where('barbers.0.name', 'Andi')->has('latest', 1)->where('lowStock', fn ($v) => $v !== null));

    actingInOutlet($this->cashier, $this->outlet)->get(route('dashboard'))->assertOk()
        ->assertInertia(fn (Assert $p) => $p->where('kpi.today.transactions', 1)->missing('kpi.today.total')
            ->where('chart', null)->where('barbers.0.revenue', null)->where('lowStock', null));
});
