<?php

use App\Enums\OutletRole;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->kemuning = outletWith($this->owner, attributes: ['name' => 'Barber Kemuning', 'code' => 'KMN001']);
    $this->solo = outletWith($this->owner, attributes: ['name' => 'Barber Solo', 'code' => 'SLO001']);
    $this->foreign = outletWith(User::factory()->create(), attributes: ['name' => 'Barber Lain', 'code' => 'LAIN01']);
});

function access(array $map): array
{
    return collect($map)->mapWithKeys(fn ($role, $id) => [$id => ['enabled' => '1', 'role' => $role]])->all();
}

// FLOW 5: Owner -> Tambah User -> Assign Outlet -> Pilih Role
test('owner adds a user with roles in several outlets', function () {
    actingInOutlet($this->owner, $this->kemuning)->post('/management/users', [
        'name' => 'Budi',
        'username' => 'budi',
        'email' => 'budi@example.com',
        'password' => 'password123',
        'password_confirmation' => 'password123',
        'access' => access([$this->kemuning->id => 'admin', $this->solo->id => 'cashier']),
    ])->assertRedirect(route('management.users.index'));

    $budi = User::where('email', 'budi@example.com')->firstOrFail();

    expect(Hash::check('password123', $budi->password))->toBeTrue()
        ->and($budi->outlets()->find($this->kemuning->id)->pivot->role)->toBe(OutletRole::Admin)
        ->and($budi->outlets()->find($this->solo->id)->pivot->role)->toBe(OutletRole::Cashier);

    $this->get('/management/users')->assertInertia(fn (Assert $page) => $page->where('users.data', fn ($u) => collect($u)->contains('username', 'budi')));
});

test('owner cannot grant access to an outlet they do not own', function () {
    actingInOutlet($this->owner, $this->kemuning)->post('/management/users', [
        'name' => 'Eve', 'username' => 'eve', 'email' => 'eve@example.com',
        'password' => 'password123', 'password_confirmation' => 'password123',
        'access' => access([$this->foreign->id => 'owner']),
    ])->assertSessionHasErrors('access');

    expect(User::where('email', 'eve@example.com')->exists())->toBeFalse();
});

test('user list only shows members of the active outlet', function () {
    $soloOnly = User::factory()->create(['name' => 'Hanya Solo']);
    $this->solo->users()->attach($soloOnly, ['role' => 'cashier']);

    $names = fn ($users) => collect($users)->pluck('name');

    actingInOutlet($this->owner, $this->kemuning)->get('/management/users')
        ->assertInertia(fn (Assert $page) => $page->where('users.data', fn ($u) => ! $names($u)->contains('Hanya Solo')));
    actingInOutlet($this->owner, $this->solo)->get('/management/users')
        ->assertInertia(fn (Assert $page) => $page->where('users.data', fn ($u) => $names($u)->contains('Hanya Solo')));
});

test('owner changes role, assigns and unassigns outlets', function () {
    $budi = User::factory()->create();
    $this->kemuning->users()->attach($budi, ['role' => 'cashier']);

    actingInOutlet($this->owner, $this->kemuning)->put(route('management.users.update', $budi), [
        'name' => $budi->name, 'username' => $budi->username, 'email' => $budi->email,
        'access' => access([$this->kemuning->id => 'admin', $this->solo->id => 'cashier']),
    ])->assertRedirect(route('management.users.index'));

    expect($budi->outlets()->find($this->kemuning->id)->pivot->role)->toBe(OutletRole::Admin)
        ->and($budi->isMemberOf($this->solo))->toBeTrue();

    $this->put(route('management.users.update', $budi), [
        'name' => $budi->name, 'username' => $budi->username, 'email' => $budi->email,
        'access' => access([$this->kemuning->id => 'admin']),
    ]);

    expect($budi->isMemberOf($this->solo))->toBeFalse();
});

test('updating access never touches memberships in outlets the owner does not own', function () {
    $budi = User::factory()->create(['name' => 'Budi Asli']);
    $this->kemuning->users()->attach($budi, ['role' => 'cashier']);
    $this->foreign->users()->attach($budi, ['role' => 'admin']);

    actingInOutlet($this->owner, $this->kemuning)->put(route('management.users.update', $budi), [
        'name' => 'Diganti', 'username' => 'diganti', 'email' => 'hijack@example.com', 'password' => 'newpassword1', 'password_confirmation' => 'newpassword1',
        'access' => access([$this->kemuning->id => 'admin']),
    ])->assertRedirect();

    $budi->refresh();
    expect($budi->isMemberOf($this->foreign))->toBeTrue()
        // Budi juga bekerja di outlet lain -> identitasnya terkunci.
        ->and($budi->name)->toBe('Budi Asli')
        ->and($budi->email)->not->toBe('hijack@example.com');
});

test('owner removes and deactivates a user access in the active outlet', function () {
    $budi = User::factory()->create();
    $this->kemuning->users()->attach($budi, ['role' => 'cashier']);

    actingInOutlet($this->owner, $this->kemuning)->patch(route('management.users.toggle', $budi));
    expect($budi->outlets()->find($this->kemuning->id)->pivot->is_active)->toBeFalse();

    $this->delete(route('management.users.destroy', $budi))->assertRedirect(route('management.users.index'));
    expect($budi->isMemberOf($this->kemuning))->toBeFalse()
        ->and($budi->fresh())->not->toBeNull(); // akun tidak dihapus
});

test('owner cannot manage users outside the active outlet', function () {
    $stranger = User::factory()->create();
    $this->foreign->users()->attach($stranger, ['role' => 'cashier']);

    actingInOutlet($this->owner, $this->kemuning)->get(route('management.users.edit', $stranger))->assertForbidden();
    $this->delete(route('management.users.destroy', $stranger))->assertForbidden();
    $this->put(route('management.users.update', $stranger), ['access' => access([$this->kemuning->id => 'owner'])])->assertForbidden();
});

test('owner cannot edit their own access (prevents lock-out)', function () {
    actingInOutlet($this->owner, $this->kemuning)->get(route('management.users.edit', $this->owner))->assertForbidden();
    $this->delete(route('management.users.destroy', $this->owner))->assertForbidden();
});

test('create and edit pages render, with identity locked for users of other businesses', function () {
    $local = User::factory()->create();
    $shared = User::factory()->create();
    $this->kemuning->users()->attach($local, ['role' => 'cashier']);
    $this->kemuning->users()->attach($shared, ['role' => 'cashier']);
    $this->foreign->users()->attach($shared, ['role' => 'cashier']);

    $outletNames = fn ($o) => collect($o)->pluck('name')->sort()->values()->all() === ['Barber Kemuning', 'Barber Solo'];

    actingInOutlet($this->owner, $this->kemuning)->get(route('management.users.create'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Management/Users/Form')->where('user', null)->where('ownedOutlets', $outletNames));
    $this->get(route('management.users.edit', $local))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('user.id', $local->id)->where('canEditIdentity', true));
    $this->get(route('management.users.edit', $shared))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('user.id', $shared->id)->where('canEditIdentity', false));
});
