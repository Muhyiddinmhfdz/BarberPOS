<?php

use App\Enums\OutletRole;
use App\Models\Scopes\OutletScope;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Tests\Fixtures\DemoTransaction;

beforeEach(function () {
    Schema::create('demo_transactions', function (Blueprint $table) {
        $table->id();
        $table->foreignId('outlet_id')->constrained();
        $table->string('code');
        $table->timestamps();
        $table->index(['outlet_id', 'created_at']);
    });

    $this->owner = User::factory()->create();
    $this->outletA = outletWith($this->owner, attributes: ['code' => 'AAA001']);
    $this->outletB = outletWith($this->owner, attributes: ['code' => 'BBB001']);

    DemoTransaction::forceCreate(['outlet_id' => $this->outletA->id, 'code' => 'TRX-A001']);
    $this->trxB = DemoTransaction::forceCreate(['outlet_id' => $this->outletB->id, 'code' => 'TRX-B001']);

    Route::middleware(['web', 'auth', 'outlet'])->group(function () {
        Route::get('/_test/transactions', fn () => DemoTransaction::query()->pluck('code'));
        Route::get('/_test/transactions/{transaction}', fn (DemoTransaction $transaction) => $transaction->code);
        Route::post('/_test/transactions', fn () => DemoTransaction::create(['code' => request('code')])->outlet_id);
        Route::post('/_test/transactions-forged', fn () => DemoTransaction::forceCreate(['code' => 'X', 'outlet_id' => request('outlet_id')]));
    });
});

test('outlet A only sees TRX-A001', function () {
    actingInOutlet($this->owner, $this->outletA)
        ->get('/_test/transactions')
        ->assertExactJson(['TRX-A001']);
});

test('switching to outlet B shows only TRX-B001', function () {
    actingInOutlet($this->owner, $this->outletA)->post(route('outlets.switch', $this->outletB));

    $this->get('/_test/transactions')->assertExactJson(['TRX-B001']);
});

test('manipulating the URL does not leak other outlet data', function () {
    actingInOutlet($this->owner, $this->outletA)
        ->get('/_test/transactions?outlet_id='.$this->outletB->id)
        ->assertExactJson(['TRX-A001']);

    // Route model binding ikut ter-scope -> ID milik outlet B = 404.
    $this->get('/_test/transactions/'.$this->trxB->id)->assertNotFound();
});

test('a user without access to outlet B cannot reach its data at all', function () {
    $cashier = User::factory()->create();
    $this->outletA->users()->attach($cashier, ['role' => OutletRole::Cashier->value]);

    actingInOutlet($cashier, $this->outletB)   // session dimanipulasi ke outlet B
        ->get('/_test/transactions')
        ->assertExactJson(['TRX-A001']);       // dikembalikan ke outlet yang sah
});

test('new records are stamped with the active outlet automatically', function () {
    actingInOutlet($this->owner, $this->outletB)
        ->post('/_test/transactions', ['code' => 'TRX-B002', 'outlet_id' => $this->outletA->id])
        ->assertOk()
        ->assertContent((string) $this->outletB->id);
});

test('forging outlet_id for another outlet is rejected', function () {
    $this->withoutExceptionHandling();

    actingInOutlet($this->owner, $this->outletA)
        ->post('/_test/transactions-forged', ['outlet_id' => $this->outletB->id]);
})->throws(LogicException::class);

test('queries without an active outlet return nothing (fail-closed)', function () {
    expect(DemoTransaction::count())->toBe(0)
        ->and(DemoTransaction::withoutGlobalScope(OutletScope::class)->count())->toBe(2)
        ->and(DemoTransaction::forOutlet($this->outletB)->pluck('code')->all())->toBe(['TRX-B001']);
});

test('a page still showing another outlet cannot save into the active outlet', function () {
    $from = fn ($outlet) => ['X-Outlet-Id' => (string) $outlet->id];

    actingInOutlet($this->owner, $this->outletB)->postJson('/_test/transactions', ['code' => 'X'], $from($this->outletA))
        ->assertStatus(409)->assertJsonPath('outlet_changed', true);
    actingInOutlet($this->owner, $this->outletB)->post('/_test/transactions', ['code' => 'X'], [...$from($this->outletA), 'X-Inertia' => 'true'])
        ->assertStatus(409)->assertHeader('X-Inertia-Location')->assertSessionHas('error');
    expect(DemoTransaction::withoutGlobalScope(OutletScope::class)->count())->toBe(2);

    actingInOutlet($this->owner, $this->outletB)->postJson('/_test/transactions', ['code' => 'X'], $from($this->outletB))->assertOk();
    actingInOutlet($this->owner, $this->outletB)->getJson('/_test/transactions', $from($this->outletA))->assertOk();
});
