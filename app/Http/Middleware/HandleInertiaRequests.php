<?php

namespace App\Http\Middleware;

use App\Enums\Ability;
use App\Models\Outlet;
use App\Services\CurrentOutletService;
use Illuminate\Http\Request;
use Inertia\Middleware;

/**
 * Data yang otomatis tersedia di SEMUA halaman React (usePage().props).
 * Nilai dibungkus closure agar hanya dihitung saat dibutuhkan.
 */
class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $currentOutlet = app(CurrentOutletService::class);

        return [
            ...parent::share($request),

            'appName' => config('app.name'),

            'auth' => [
                'user' => fn () => $request->user()?->only(['id', 'name', 'username', 'email']),
            ],

            // Outlet aktif + role user di outlet tersebut (null jika belum dipilih).
            'outlet' => fn () => ($outlet = $currentOutlet->get())
                ? $outlet->only(['id', 'name', 'code'])
                : null,

            'role' => fn () => ($role = $currentOutlet->role())
                ? ['value' => $role->value, 'label' => $role->label()]
                : null,

            // Daftar outlet untuk dropdown "pindah outlet".
            'outlets' => fn () => $request->user()
                ? $currentOutlet->accessibleOutlets()->map(fn (Outlet $o) => [
                    'id' => $o->id,
                    'name' => $o->name,
                    'code' => $o->code,
                    'role' => $o->pivot->role->label(),
                ])->values()
                : [],

            // Hak akses di outlet aktif, untuk menampilkan/menyembunyikan menu.
            // Hanya untuk UX: backend tetap memeriksa izin di setiap request.
            'can' => fn () => $request->user()
                ? collect(Ability::cases())->mapWithKeys(fn (Ability $a) => [$a->value => $request->user()->can($a->value)])
                : (object) [],

            // Menu modul (config/pos.php) yang boleh diakses.
            'menu' => fn () => $request->user()
                ? collect(config('pos.modules'))
                    ->filter(fn (array $m) => ($m['sidebar'] ?? true) && $request->user()->can($m['ability']))
                    ->map(fn (array $m, string $key) => [
                        'key' => $key,
                        'label' => $m['label'],
                        'icon' => $m['icon'],
                        'section' => $m['section'],
                        'route' => $m['route'] ?? "modules.{$key}",
                        // pola untuk menandai menu aktif (mis. services.* mencakup create/edit)
                        'active' => [isset($m['route']) ? "{$key}.*" : "modules.{$key}", ...($m['also_active'] ?? [])],
                    ])->values()
                : [],

            'flash' => [
                'status' => fn () => $request->session()->get('status'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }
}
