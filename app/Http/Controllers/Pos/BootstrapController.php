<?php

namespace App\Http\Controllers\Pos;

use App\Enums\Ability;
use App\Http\Controllers\Controller;
use App\Models\Outlet;
use App\Services\CurrentOutletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * GET /pos/api/bootstrap
 *
 * Data awal yang dibutuhkan React untuk menjalankan layar kasir.
 * Selalu berdasarkan outlet aktif di session (bukan parameter dari frontend).
 * Nantinya diperluas dengan katalog layanan/produk/barber untuk disimpan offline.
 */
class BootstrapController extends Controller
{
    public function __invoke(Request $request, CurrentOutletService $currentOutlet): JsonResponse
    {
        $user = $request->user();
        $outlet = $currentOutlet->get();
        $role = $currentOutlet->role();

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
            ],
            'outlet' => [
                'id' => $outlet->id,
                'name' => $outlet->name,
                'code' => $outlet->code,
                'address' => $outlet->address,
                'phone' => $outlet->phone,
            ],
            'role' => [
                'value' => $role->value,
                'label' => $role->label(),
            ],
            'abilities' => collect($role->abilities())->map(fn (Ability $a) => $a->value)->values(),
            'outlets' => $currentOutlet->accessibleOutlets()->map(fn (Outlet $o) => [
                'id' => $o->id,
                'name' => $o->name,
                'code' => $o->code,
                'role' => $o->pivot->role->label(),
            ])->values(),
            'server_time' => now()->toIso8601String(),
        ]);
    }
}
