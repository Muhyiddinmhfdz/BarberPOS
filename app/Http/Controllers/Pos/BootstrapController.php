<?php

namespace App\Http\Controllers\Pos;

use App\Enums\Ability;
use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\CashSession;
use App\Models\Discount;
use App\Models\Outlet;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Service;
use App\Services\CurrentOutletService;
use App\Services\SaleCatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * GET /pos/api/bootstrap
 *
 * Data awal yang dibutuhkan React untuk menjalankan layar kasir.
 * Selalu berdasarkan outlet aktif di session (bukan parameter dari frontend).
 * Berisi katalog aktif (layanan, produk, kapster, metode bayar, diskon) agar kasir
 * cukup memuat sekali; disimpan juga di perangkat (IndexedDB) untuk mode offline.
 * catalog_version menandai isi katalog ini, dipakai server saat menghitung transaksi offline.
 */
class BootstrapController extends Controller
{
    public function __invoke(Request $request, CurrentOutletService $currentOutlet, SaleCatalogService $catalogs): JsonResponse
    {
        $user = $request->user();
        $outlet = $currentOutlet->get();
        $role = $currentOutlet->role();

        $services = Service::where('is_active', true)->orderBy('name')->get(['id', 'name', 'price', 'duration_minutes', 'description']);
        $products = Product::where('is_active', true)->orderBy('name')->get(['id', 'name', 'price', 'description', 'stock', 'min_stock']);
        $barbers = Barber::where('is_active', true)->orderBy('name')->get(['id', 'name', 'commission_percent']);
        $paymentMethods = PaymentMethod::with('bankAccount')->where('is_active', true)
            ->orderByRaw("case type when 'cash' then 0 when 'qris' then 1 else 2 end")->orderBy('name')->get();
        $discounts = Discount::where('is_active', true)->orderBy('scope')->orderBy('name')->get();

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
                // Isi struk yang dibuat perangkat saat offline (sama dengan App\Support\Receipt).
                'receipt' => [
                    'header' => $outlet->setting('receipt_header'),
                    'footer' => $outlet->setting('receipt_footer'),
                    'logo_url' => $outlet->setting('show_logo') ? $outlet->logoUrl() : null,
                ],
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
            'catalog_version' => $catalogs->publish($outlet, $services, $products, $barbers, $paymentMethods, $discounts),
            'catalog' => [
                'services' => $services,
                'products' => $products->map(fn (Product $p) => [...$p->only(['id', 'name', 'price', 'description', 'stock']), 'stock_status' => $p->stockStatus()]),
                'barbers' => $barbers->map(fn (Barber $b) => $b->only(['id', 'name'])),
                'payment_methods' => $paymentMethods->map(fn (PaymentMethod $m) => [
                    'id' => $m->id,
                    'name' => $m->name,
                    'type' => $m->type->value,
                    'type_label' => $m->type->label(),
                    'bank_account' => $m->bankAccount?->label(),
                ]),
                'discounts' => $discounts->map(fn (Discount $d) => [
                    'id' => $d->id,
                    'name' => $d->name,
                    'type' => $d->type->value,
                    'value' => (float) $d->value,
                    'label' => $d->valueLabel(),
                    'scope' => $d->scope->value,
                ]),
            ],
            // Aturan outlet yang memengaruhi layar kasir.
            'rules' => [
                'allow_negative_stock' => (bool) $outlet->setting('allow_negative_stock'),
                'require_cash_session' => (bool) $outlet->setting('require_cash_session'),
            ],
            'cash_session' => ($session = CashSession::whereNull('closed_at')->first())
                ? ['open' => true, 'opened_at' => $session->opened_at->toIso8601String()]
                : ['open' => false],
            'timezone' => config('pos.timezone'),
            'server_time' => now()->toIso8601String(),
        ]);
    }
}
