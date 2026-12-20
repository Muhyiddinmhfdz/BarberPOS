<?php

namespace App\Policies;

use App\Enums\Ability;
use App\Models\Outlet;
use App\Models\User;
use App\Services\CurrentOutletService;

class OutletPolicy
{
    public function __construct(private readonly CurrentOutletService $currentOutlet) {}

    /** Menu Management > Outlet: hanya owner di outlet aktif. */
    public function viewAny(User $user): bool
    {
        return $this->currentOutlet->allowsFor($user, Ability::ManageOutlets);
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    /** Owner hanya boleh mengedit outlet yang memang dimilikinya. */
    public function update(User $user, Outlet $outlet): bool
    {
        return $this->viewAny($user) && $user->isOwnerOf($outlet);
    }

    /** Pindah outlet: hanya ke outlet yang bisa diakses (aktif & membership aktif). */
    public function switch(User $user, Outlet $outlet): bool
    {
        return $user->is($this->currentOutlet->user()) && $this->currentOutlet->canAccess($outlet);
    }
}
