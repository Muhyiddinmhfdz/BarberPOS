<?php

namespace App\Http\Controllers;

use App\Models\Outlet;
use App\Services\CurrentOutletService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class OutletSelectionController extends Controller
{
    public function __construct(private readonly CurrentOutletService $currentOutlet) {}

    /** GET /outlets : daftar outlet yang bisa diakses user. */
    public function index(): Response
    {
        return Inertia::render('Outlets/Index', [
            'choices' => $this->choices(),
        ]);
    }

    /** GET /outlets/select : halaman pilih outlet setelah login. */
    public function select(Request $request): Response|RedirectResponse
    {
        if ($this->currentOutlet->accessibleOutlets()->isEmpty() && $request->user()->outlets()->doesntExist()) {
            return redirect()->route('outlets.create-first');
        }

        return Inertia::render('Outlets/Select', [
            'choices' => $this->choices(),
        ]);
    }

    /**
     * POST /outlets/switch/{outlet}
     * Akses selalu dicek di backend -> 403 jika user tidak berhak.
     */
    public function switch(Outlet $outlet): RedirectResponse
    {
        Gate::authorize('switch', $outlet);

        $outlet = $this->currentOutlet->switchTo($outlet);

        return redirect()
            ->intended(route('dashboard'))
            ->with('status', "Outlet aktif: {$outlet->name}");
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function choices(): array
    {
        return $this->currentOutlet->accessibleOutlets()->map(fn (Outlet $o) => [
            'id' => $o->id,
            'name' => $o->name,
            'code' => $o->code,
            'address' => $o->address,
            'role' => ['value' => $o->pivot->role->value, 'label' => $o->pivot->role->label()],
        ])->values()->all();
    }
}
