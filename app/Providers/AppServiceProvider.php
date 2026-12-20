<?php

namespace App\Providers;

use App\Enums\Ability;
use App\Models\User;
use App\Services\CurrentOutletService;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Satu instance per request (aman untuk Octane / queue worker).
        $this->app->scoped(CurrentOutletService::class);
    }

    public function boot(): void
    {
        // Gate untuk setiap ability, dievaluasi berdasarkan role di outlet aktif.
        // Dipakai di route (->middleware('can:pos')), Blade (@can('pos')) dan controller.
        foreach (Ability::cases() as $ability) {
            Gate::define(
                $ability->value,
                fn (User $user) => $this->app->make(CurrentOutletService::class)->allowsFor($user, $ability),
            );
        }
    }
}
