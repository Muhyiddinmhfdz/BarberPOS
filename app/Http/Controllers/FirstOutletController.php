<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HandlesFailures;
use App\Http\Requests\OutletRequest;
use App\Services\CurrentOutletService;
use App\Services\OutletService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Register -> Buat Outlet Pertama -> Dashboard.
 * Hanya untuk user yang belum memiliki outlet yang bisa diakses.
 */
class FirstOutletController extends Controller
{
    use HandlesFailures;

    public function __construct(
        private readonly CurrentOutletService $currentOutlet,
        private readonly OutletService $outlets,
    ) {}

    public function create(): Response|RedirectResponse
    {
        if ($this->currentOutlet->accessibleOutlets()->isNotEmpty()) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('Outlets/CreateFirst');
    }

    public function store(OutletRequest $request): RedirectResponse
    {
        return $this->rescue(function () use ($request) {
            if ($this->currentOutlet->accessibleOutlets()->isNotEmpty()) {
                return redirect()->route('dashboard');
            }

            $outlet = $this->outlets->createFirstOutlet(
                $request->user(),
                $request->safe()->only(['name', 'code', 'address', 'phone']) + ['is_active' => true],
            );

            return redirect()->route('dashboard')
                ->with('status', "Outlet {$outlet->name} berhasil dibuat. Selamat datang!");
        }, 'Outlet gagal dibuat. Silakan coba lagi.');
    }
}
