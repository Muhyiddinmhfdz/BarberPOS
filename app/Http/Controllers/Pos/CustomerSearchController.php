<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Support\Sanitizer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * GET /pos/api/customers?search=budi — cari pelanggan outlet aktif untuk keranjang (maks. 10).
 * GET /pos/api/customers?all=1 — daftar ringkas untuk disimpan di perangkat (pencarian saat offline).
 */
class CustomerSearchController extends Controller
{
    /** Batas pelanggan yang disimpan di perangkat; yang terbaru didahulukan. */
    private const OFFLINE_LIMIT = 5000;

    public function __invoke(Request $request): JsonResponse
    {
        if ($request->boolean('all')) {
            return response()->json([
                'data' => Customer::query()->latest('updated_at')->latest('id')->limit(self::OFFLINE_LIMIT)->get(['id', 'name', 'phone', 'is_member']),
            ]);
        }

        $search = mb_substr(Sanitizer::text($request->query('search')) ?? '', 0, 50);
        $term = '%'.addcslashes($search, '%_\\').'%';
        $digits = preg_replace('/\D/', '', $search);

        $customers = Customer::query()
            ->when($search !== '', fn (Builder $q) => $q->where(fn (Builder $q) => $q
                ->where('name', 'like', $term)
                ->when(strlen($digits) >= 3, fn (Builder $q) => $q->orWhere('phone', 'like', '%'.$digits.'%'))))
            ->orderByDesc('is_member')
            ->orderBy('name')
            ->limit(10)
            ->get(['id', 'name', 'phone', 'is_member']);

        return response()->json(['data' => $customers]);
    }
}
