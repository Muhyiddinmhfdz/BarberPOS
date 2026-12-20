<?php

namespace App\Policies;

use App\Enums\Ability;
use App\Models\User;
use App\Services\CurrentOutletService;

class UserPolicy
{
    public function __construct(private readonly CurrentOutletService $currentOutlet) {}

    /** Menu Management > Users: hanya owner di outlet aktif. */
    public function viewAny(User $actor): bool
    {
        return $this->currentOutlet->allowsFor($actor, Ability::ManageUsers);
    }

    public function create(User $actor): bool
    {
        return $this->viewAny($actor);
    }

    /**
     * Kelola akses $target: $target harus anggota outlet aktif,
     * dan owner tidak mengubah aksesnya sendiri (mencegah terkunci).
     */
    public function update(User $actor, User $target): bool
    {
        $outletId = $this->currentOutlet->id();

        return $this->viewAny($actor)
            && ! $actor->is($target)
            && $outletId !== null
            && $target->isMemberOf($outletId);
    }

    public function delete(User $actor, User $target): bool
    {
        return $this->update($actor, $target);
    }

    /**
     * Ubah nama/email/password user lain: hanya jika SEMUA membership $target
     * berada di outlet milik $actor. Mencegah owner bisnis lain mengambil alih
     * akun yang juga bekerja di tempat lain.
     */
    public function updateIdentity(User $actor, User $target): bool
    {
        if (! $this->update($actor, $target)) {
            return false;
        }

        $ownedIds = $actor->ownedOutlets()->pluck('outlets.id');

        return $target->outlets()->whereNotIn('outlets.id', $ownedIds)->doesntExist();
    }
}
