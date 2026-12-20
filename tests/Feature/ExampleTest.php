<?php

use App\Models\User;

it('redirects guests from home to login', function () {
    $this->get('/')->assertRedirect(route('login'));
});

it('redirects authenticated users from home to dashboard', function () {
    $this->actingAs(User::factory()->create())->get('/')->assertRedirect(route('dashboard'));
});
