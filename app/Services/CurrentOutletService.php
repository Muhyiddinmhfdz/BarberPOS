<?php

namespace App\Services;

use App\Enums\Ability;
use App\Enums\OutletRole;
use App\Models\Outlet;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Auth\Factory as AuthFactory;
use Illuminate\Contracts\Session\Session;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Satu-satunya tempat yang tahu "outlet mana yang sedang aktif".
 *
 * - ID outlet aktif disimpan di session (current_outlet_id).
 * - Setiap kali dibaca, ID tersebut DIVALIDASI ulang terhadap daftar outlet
 *   yang memang boleh diakses user. Nilai session yang tidak valid dibuang.
 * - Di-bind sebagai "scoped" sehingga cache-nya hanya hidup selama 1 request.
 */
class CurrentOutletService
{
    public const SESSION_KEY = 'current_outlet_id';

    /** @var Collection<int, Outlet>|null */
    private ?Collection $accessible = null;

    private ?int $cachedForUserId = null;

    public function __construct(
        private readonly AuthFactory $auth,
        private readonly Session $session,
    ) {}

    public function user(): ?User
    {
        return $this->auth->guard()->user();
    }

    /**
     * Outlet yang bisa diakses user login (membership aktif + outlet aktif).
     * Setiap item memiliki ->pivot (OutletUser) berisi role user di outlet tsb.
     *
     * @return Collection<int, Outlet>
     */
    public function accessibleOutlets(): Collection
    {
        $user = $this->user();

        if (! $user) {
            return collect();
        }

        if ($this->accessible === null || $this->cachedForUserId !== $user->getKey()) {
            $this->accessible = $user->accessibleOutlets()->get();
            $this->cachedForUserId = $user->getKey();
        }

        return $this->accessible;
    }

    /**
     * Outlet aktif, atau null jika belum dipilih / sudah tidak boleh diakses.
     */
    public function get(): ?Outlet
    {
        $id = $this->session->get(self::SESSION_KEY);

        if ($id === null) {
            return null;
        }

        $outlet = $this->findAccessible((int) $id);

        if (! $outlet) {
            // Akses dicabut / outlet dinonaktifkan / session dimanipulasi.
            $this->session->forget(self::SESSION_KEY);
        }

        return $outlet;
    }

    public function id(): ?int
    {
        return $this->get()?->getKey();
    }

    public function role(): ?OutletRole
    {
        return $this->get()?->pivot?->role;
    }

    public function allows(Ability $ability): bool
    {
        return (bool) $this->role()?->allows($ability);
    }

    /**
     * Dipakai oleh Gate: ability hanya berlaku untuk user yang sedang login.
     */
    public function allowsFor(User $user, Ability $ability): bool
    {
        return $user->is($this->user()) && $this->allows($ability);
    }

    public function canAccess(Outlet|int $outlet): bool
    {
        return $this->findAccessible($outlet instanceof Outlet ? $outlet->getKey() : $outlet) !== null;
    }

    /**
     * Ganti outlet aktif. Selalu cek akses di backend.
     *
     * @throws AuthorizationException
     */
    public function switchTo(Outlet|int $outlet): Outlet
    {
        $accessible = $this->findAccessible($outlet instanceof Outlet ? $outlet->getKey() : $outlet);

        if (! $accessible) {
            throw new AuthorizationException('Anda tidak memiliki akses ke outlet ini.');
        }

        $this->session->put(self::SESSION_KEY, $accessible->getKey());

        // Presisi mikrodetik agar perpindahan cepat tetap urut dengan benar.
        DB::table('outlet_user')
            ->where('user_id', $this->user()->getKey())
            ->where('outlet_id', $accessible->getKey())
            ->update(['last_selected_at' => now()->format('Y-m-d H:i:s.u')]);

        return $accessible;
    }

    /**
     * Tentukan outlet aktif secara otomatis:
     * 1. outlet di session (jika masih valid),
     * 2. satu-satunya outlet yang dimiliki,
     * 3. outlet yang terakhir dipilih,
     * selain itu null (user harus memilih manual).
     */
    public function resolve(): ?Outlet
    {
        if ($outlet = $this->get()) {
            return $outlet;
        }

        $outlets = $this->accessibleOutlets();

        if ($outlets->count() === 1) {
            return $this->switchTo($outlets->first());
        }

        $last = $outlets
            ->filter(fn (Outlet $o) => $o->pivot->last_selected_at !== null)
            ->sortByDesc(fn (Outlet $o) => $o->pivot->last_selected_at)
            ->first();

        return $last ? $this->switchTo($last) : null;
    }

    public function forget(): void
    {
        $this->session->forget(self::SESSION_KEY);
    }

    /**
     * Buang cache daftar outlet (mis. setelah membuat outlet / mengubah akses).
     */
    public function refresh(): void
    {
        $this->accessible = null;
        $this->cachedForUserId = null;
    }

    private function findAccessible(int $outletId): ?Outlet
    {
        return $this->accessibleOutlets()->first(fn (Outlet $o) => $o->getKey() === $outletId);
    }
}
