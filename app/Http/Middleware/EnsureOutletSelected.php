<?php

namespace App\Http\Middleware;

use App\Models\Outlet;
use App\Services\CurrentOutletService;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * Pastikan request memiliki outlet aktif yang valid untuk user login.
 *
 * - Belum punya outlet sama sekali  -> /outlets/create-first
 * - Punya outlet tapi belum memilih -> /outlets/select
 * - Halaman menampilkan outlet lain (outlet diganti dari tab lain) -> perubahan data ditolak
 */
class EnsureOutletSelected
{
    public function __construct(private readonly CurrentOutletService $currentOutlet) {}

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            return redirect()->guest(route('login'));
        }

        // Selalu baca ulang hak akses di awal request: akses yang baru dicabut
        // atau outlet yang baru dinonaktifkan langsung berlaku.
        $this->currentOutlet->refresh();

        if ($outlet = $this->currentOutlet->resolve()) {
            return $this->pageShowsAnotherOutlet($request, $outlet) ? $this->outletChanged($request, $outlet) : $next($request);
        }

        // Request API (React): balas JSON, biar frontend yang mengarahkan user.
        if ($request->expectsJson()) {
            return response()->json([
                'message' => 'Outlet belum dipilih.',
                'redirect' => route('outlets.select'),
            ], 409);
        }

        if ($request->isMethod('GET')) {
            $request->session()->put('url.intended', $request->fullUrl());
        }

        if ($user->outlets()->doesntExist()) {
            return redirect()->route('outlets.create-first');
        }

        return redirect()->route('outlets.select');
    }

    /** Browser mengirim outlet yang sedang tampil di layar (resources/js/lib/pageOutlet.js). */
    private function pageShowsAnotherOutlet(Request $request, Outlet $outlet): bool
    {
        $shown = $request->header('X-Outlet-Id');

        return $shown !== null && ! $request->isMethodSafe() && (int) $shown !== $outlet->getKey();
    }

    private function outletChanged(Request $request, Outlet $outlet): Response
    {
        $message = "Data belum disimpan: outlet aktif sudah berganti ke {$outlet->name} dari tab lain. Muat ulang halaman ini lalu coba lagi.";

        if ($request->header('X-Inertia')) {
            $request->session()->flash('error', $message);

            return Inertia::location(url()->previous());
        }

        return response()->json(['message' => $message, 'outlet_changed' => true], 409);
    }
}
