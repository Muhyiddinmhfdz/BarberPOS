<?php

namespace App\Services;

use App\Enums\OutletRole;
use App\Models\Outlet;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Mengelola akses user ke outlet (pivot outlet_user).
 *
 * Aturan:
 * - Owner hanya bisa memberi/mencabut akses di outlet yang DIA miliki.
 * - Setiap outlet harus tetap punya minimal 1 owner aktif.
 */
class OutletMembershipService
{
    /**
     * @param  array{name: string, email: string, password: string}  $userData
     * @param  array<int, string>  $assignments  outlet_id => role
     */
    public function createUser(User $actor, array $userData, array $assignments): User
    {
        return DB::transaction(function () use ($actor, $userData, $assignments) {
            $user = User::create($userData);
            $user->forceFill(['email_verified_at' => now()])->save();

            $this->syncAccess($actor, $user, $assignments);

            return $user;
        });
    }

    /**
     * Sinkronkan akses $target pada outlet-outlet milik $actor.
     * Membership di outlet yang bukan milik $actor tidak disentuh.
     *
     * @param  array<int, string>  $assignments  outlet_id => role (hanya yang dicentang)
     */
    public function syncAccess(User $actor, User $target, array $assignments): void
    {
        DB::transaction(function () use ($actor, $target, $assignments) {
            $ownedIds = $actor->ownedOutlets()->pluck('outlets.id')->map(fn ($id) => (int) $id);

            $foreign = array_diff(array_keys($assignments), $ownedIds->all());
            if ($foreign !== []) {
                throw ValidationException::withMessages([
                    'access' => 'Anda hanya dapat memberi akses ke outlet milik Anda.',
                ]);
            }

            $existing = $target->outlets()
                ->whereIn('outlets.id', $ownedIds)
                ->get()
                ->keyBy(fn (Outlet $o) => $o->getKey());

            foreach ($ownedIds as $outletId) {
                $role = $assignments[$outletId] ?? null;

                if ($role === null) {
                    if ($existing->has($outletId)) {
                        $target->outlets()->detach($outletId);
                    }

                    continue;
                }

                if ($existing->has($outletId)) {
                    $target->outlets()->updateExistingPivot($outletId, ['role' => $role]);
                } else {
                    $target->outlets()->attach($outletId, ['role' => $role, 'is_active' => true]);
                }
            }

            foreach ($ownedIds as $outletId) {
                $this->ensureOutletHasOwner($outletId);
            }
        });
    }

    public function removeFromOutlet(Outlet $outlet, User $target): void
    {
        DB::transaction(function () use ($outlet, $target) {
            $outlet->users()->detach($target->getKey());
            $this->ensureOutletHasOwner($outlet->getKey());
        });
    }

    public function toggleActive(Outlet $outlet, User $target): bool
    {
        return DB::transaction(function () use ($outlet, $target) {
            $membership = $outlet->users()->whereKey($target->getKey())->firstOrFail()->pivot;
            $active = ! $membership->is_active;

            $outlet->users()->updateExistingPivot($target->getKey(), ['is_active' => $active]);
            $this->ensureOutletHasOwner($outlet->getKey());

            return $active;
        });
    }

    private function ensureOutletHasOwner(int $outletId): void
    {
        $hasOwner = DB::table('outlet_user')
            ->where('outlet_id', $outletId)
            ->where('role', OutletRole::Owner->value)
            ->where('is_active', true)
            ->exists();

        if (! $hasOwner) {
            throw ValidationException::withMessages([
                'access' => 'Setiap outlet harus memiliki minimal satu owner aktif.',
            ]);
        }
    }
}
