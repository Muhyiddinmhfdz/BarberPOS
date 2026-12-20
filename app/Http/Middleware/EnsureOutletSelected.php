<?php

namespace App\Http\Middleware;

use App\Services\CurrentOutletService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Pastikan request memiliki outlet aktif yang valid untuk user login.
 *
 * - Belum punya outlet sama sekali  -> /outlets/create-first
 * - Punya outlet tapi belum memilih -> /outlets/select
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

        if ($this->currentOutlet->resolve()) {
            return $next($request);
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
}
