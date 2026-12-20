<?php

use App\Enums\OutletRole;
use App\Models\Outlet;
use App\Models\User;
use App\Services\CurrentOutletService;
use Inertia\Testing\AssertableInertia as Assert;

// FLOW 1: Register -> Create First Outlet -> Dashboard
test('new user registers, creates first outlet as owner and lands on dashboard', function () {
    $this->post('/register', [
        'name' => 'Budi',
        'username' => 'budi',
        'email' => 'budi@example.com',
        'password' => 'password123',
        'password_confirmation' => 'password123',
    ])->assertRedirect(route('outlets.create-first'));

    $this->get('/dashboard')->assertRedirect(route('outlets.create-first'));
    $this->get('/outlets/create-first')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Outlets/CreateFirst'));

    $this->post('/outlets/create-first', [
        'name' => 'Barber Kemuning',
        'code' => 'kmn001',
        'address' => 'Jl. Kemuning',
        'phone' => '08123456789',
    ])->assertRedirect(route('dashboard'));

    $user = User::where('email', 'budi@example.com')->first();
    $outlet = Outlet::where('code', 'KMN001')->firstOrFail();

    expect($user->outlets()->first()->pivot->role)->toBe(OutletRole::Owner)
        ->and(session(CurrentOutletService::SESSION_KEY))->toBe($outlet->id);

    $this->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('Dashboard')
        ->where('account.name', 'Budi')
        ->where('outletDetail.name', 'Barber Kemuning')
        ->where('role.value', 'owner'));
});

test('create first outlet validates unique code', function () {
    $other = User::factory()->create();
    outletWith($other, attributes: ['code' => 'KMN001']);

    $this->actingAs(User::factory()->create())
        ->post('/outlets/create-first', ['name' => 'X', 'code' => 'KMN001'])
        ->assertSessionHasErrors('code');
});

test('user that already has an outlet cannot use create-first again', function () {
    $user = User::factory()->create();
    outletWith($user);

    $this->actingAs($user)->get('/outlets/create-first')->assertRedirect(route('dashboard'));
    $this->post('/outlets/create-first', ['name' => 'Y', 'code' => 'YYY001'])->assertRedirect(route('dashboard'));

    expect(Outlet::where('code', 'YYY001')->exists())->toBeFalse();
});

// FLOW 2: Login -> Dashboard
test('login with a single outlet activates it automatically', function () {
    $user = User::factory()->create(['password' => 'password123']);
    $outlet = outletWith($user, OutletRole::Cashier);

    $this->post('/login', ['username' => $user->username, 'password' => 'password123'])
        ->assertRedirect(route('dashboard'));

    $this->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page->where('outlet.id', $outlet->id));
    expect(session(CurrentOutletService::SESSION_KEY))->toBe($outlet->id);
});

test('login with several outlets and no history asks to choose', function () {
    $user = User::factory()->create(['password' => 'password123']);
    outletWith($user);
    outletWith($user);

    $this->post('/login', ['username' => $user->username, 'password' => 'password123']);

    $this->get('/dashboard')->assertRedirect(route('outlets.select'));
    $this->get('/outlets/select')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Outlets/Select')->has('choices', 2));
});

test('login with several outlets reuses the last selected outlet', function () {
    $user = User::factory()->create(['password' => 'password123']);
    outletWith($user);
    $last = outletWith($user);
    $user->outlets()->updateExistingPivot($last->id, ['last_selected_at' => now()]);

    $this->post('/login', ['username' => $user->username, 'password' => 'password123']);

    $this->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page->where('outlet.id', $last->id));
});

test('failed login shows a clear error', function () {
    $user = User::factory()->create();

    $this->from('/login')->post('/login', ['username' => $user->username, 'password' => 'wrong-password'])
        ->assertRedirect('/login')
        ->assertSessionHasErrors('username');

    $this->assertGuest();
});

// FLOW 6: Logout -> Login
test('logout clears the session and the active outlet, then login works again', function () {
    $user = User::factory()->create(['password' => 'password123']);
    $outlet = outletWith($user);

    actingInOutlet($user, $outlet)->post('/logout')->assertRedirect(route('login'));

    $this->assertGuest();
    expect(session(CurrentOutletService::SESSION_KEY))->toBeNull();

    $this->get('/dashboard')->assertRedirect(route('login'));

    $this->post('/login', ['username' => $user->username, 'password' => 'password123']);
    $this->assertAuthenticatedAs($user);
    $this->get('/dashboard')->assertOk();
});

test('passwords are stored hashed', function () {
    $this->post('/register', [
        'name' => 'Sari', 'username' => 'sari', 'email' => 'sari@example.com',
        'password' => 'password123', 'password_confirmation' => 'password123',
    ]);

    expect(User::where('email', 'sari@example.com')->value('password'))
        ->not->toBe('password123')
        ->toStartWith('$2y$');
});

test('seeded owner can log in with the documented credentials', function () {
    $this->seed();

    $this->post('/login', ['username' => 'owner', 'password' => 'password123']);

    $this->assertAuthenticated();
    // Owner punya 2 outlet dan belum pernah memilih -> diminta memilih.
    $this->get('/dashboard')->assertRedirect(route('outlets.select'));
});

test('the most recently selected outlet wins even when switching within the same second', function () {
    $user = User::factory()->create(['password' => 'password123']);
    $a = outletWith($user, attributes: ['name' => 'A Outlet']);
    $b = outletWith($user, attributes: ['name' => 'B Outlet']);

    actingInOutlet($user, $a)->post(route('outlets.switch', $a));
    $this->post(route('outlets.switch', $b));
    $this->post('/logout');

    $this->post('/login', ['username' => $user->username, 'password' => 'password123']);
    $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('outlet.id', $b->id));
});

test('seeded superadmin logs in with 123123123 and owns every outlet', function () {
    $this->seed();

    $this->post('/login', ['username' => 'superadmin', 'password' => '123123123']);

    $user = User::where('username', 'superadmin')->firstOrFail();
    $this->assertAuthenticatedAs($user);
    expect($user->ownedOutlets()->count())->toBe(Outlet::count())
        ->and(Outlet::count())->toBeGreaterThan(0);
});
