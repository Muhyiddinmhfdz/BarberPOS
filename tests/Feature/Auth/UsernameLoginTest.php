<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('login screen asks for username', function () {
    $this->get('/login')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Auth/Login')->has('canResetPassword'));
});

test('users log in with username and password', function () {
    $user = User::factory()->create(['username' => 'budi.kasir', 'password' => 'password123']);

    $this->post('/login', ['username' => 'budi.kasir', 'password' => 'password123', 'remember' => 'on']);

    $this->assertAuthenticatedAs($user);
});

test('username is case-insensitive and trimmed at login', function () {
    $user = User::factory()->create(['username' => 'budi', 'password' => 'password123']);

    $this->post('/login', ['username' => '  BUDI ', 'password' => 'password123']);

    $this->assertAuthenticatedAs($user);
});

test('email cannot be used in the username field', function () {
    $user = User::factory()->create(['email' => 'budi@example.com', 'password' => 'password123']);

    $this->post('/login', ['username' => $user->email, 'password' => 'password123'])
        ->assertSessionHasErrors(['username' => 'Username atau password salah.']);

    $this->assertGuest();
});

test('wrong password shows a clear error', function () {
    User::factory()->create(['username' => 'budi']);

    $this->from('/login')->post('/login', ['username' => 'budi', 'password' => 'salah'])
        ->assertRedirect('/login')
        ->assertSessionHasErrors(['username' => 'Username atau password salah.']);
});

test('registration validates username format and uniqueness', function (string $username, string $expected) {
    User::factory()->create(['username' => 'sudahada']);

    $this->post('/register', [
        'name' => 'X', 'username' => $username, 'email' => 'x@example.com',
        'password' => 'password123', 'password_confirmation' => 'password123',
    ])->assertSessionHasErrors(['username' => $expected]);
})->with([
    'taken' => ['sudahada', 'Username sudah dipakai.'],
    'taken (different case)' => ['SudahAda', 'Username sudah dipakai.'],
    'space' => ['budi santoso', 'Username hanya boleh huruf kecil, angka, titik, atau underscore, dan tidak diawali/diakhiri titik atau underscore.'],
    'leading dot' => ['.budi', 'Username hanya boleh huruf kecil, angka, titik, atau underscore, dan tidak diawali/diakhiri titik atau underscore.'],
]);

test('registration stores username in lowercase', function () {
    $this->post('/register', [
        'name' => 'Budi', 'username' => 'Budi_01', 'email' => 'budi@example.com',
        'password' => 'password123', 'password_confirmation' => 'password123',
    ]);

    expect(User::where('email', 'budi@example.com')->value('username'))->toBe('budi_01');
});

test('user can change username from profile', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->patch('/profile', ['name' => $user->name, 'username' => 'nama.baru', 'email' => $user->email])
        ->assertSessionHasNoErrors();

    expect($user->fresh()->username)->toBe('nama.baru');
});
