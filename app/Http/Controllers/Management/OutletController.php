<?php

namespace App\Http\Controllers\Management;

use App\Http\Controllers\Concerns\HandlesFailures;
use App\Http\Controllers\Controller;
use App\Http\Requests\OutletRequest;
use App\Models\Outlet;
use App\Services\OutletService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class OutletController extends Controller
{
    use HandlesFailures;

    public function __construct(private readonly OutletService $outlets) {}

    /** Semua outlet yang dimiliki owner (termasuk yang nonaktif). */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Outlet::class);

        return Inertia::render('Management/Outlets/Index', [
            'outlets' => $request->user()->ownedOutlets()
                ->withCount('activeUsers')
                ->orderBy('outlets.name')
                ->get()
                ->map(fn (Outlet $o) => [
                    ...$o->only(['id', 'name', 'code', 'phone', 'email', 'is_active']),
                    'users_count' => $o->active_users_count,
                ]),
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('create', Outlet::class);

        return Inertia::render('Management/Outlets/Form', ['outlet' => null]);
    }

    public function store(OutletRequest $request): RedirectResponse
    {
        Gate::authorize('create', Outlet::class);

        return $this->rescue(function () use ($request) {
            $outlet = $this->outlets->createForOwner($request->user(), $request->validated());

            return redirect()->route('management.outlets.index')
                ->with('status', "Outlet {$outlet->name} berhasil dibuat.");
        }, 'Outlet gagal dibuat. Silakan coba lagi.');
    }

    public function edit(Outlet $outlet): Response
    {
        Gate::authorize('update', $outlet);

        return Inertia::render('Management/Outlets/Form', [
            'outlet' => $outlet->only(['id', 'name', 'code', 'address', 'phone', 'email', 'is_active']),
        ]);
    }

    public function update(OutletRequest $request, Outlet $outlet): RedirectResponse
    {
        Gate::authorize('update', $outlet);

        return $this->rescue(function () use ($request, $outlet) {
            $this->outlets->update($outlet, $request->validated());

            return redirect()->route('management.outlets.index')
                ->with('status', "Outlet {$outlet->name} berhasil diperbarui.");
        }, 'Perubahan outlet gagal disimpan. Silakan coba lagi.');
    }

    public function toggle(Outlet $outlet): RedirectResponse
    {
        Gate::authorize('update', $outlet);

        return $this->rescue(function () use ($outlet) {
            $this->outlets->toggleActive($outlet);

            return back()->with('status', "Outlet {$outlet->name} ".($outlet->is_active ? 'diaktifkan.' : 'dinonaktifkan.'));
        }, 'Status outlet gagal diubah. Silakan coba lagi.');
    }
}
