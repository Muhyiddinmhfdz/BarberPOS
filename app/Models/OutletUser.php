<?php

namespace App\Models;

use App\Enums\OutletRole;
use Illuminate\Database\Eloquent\Relations\Pivot;

/**
 * Membership user di sebuah outlet (pivot outlet_user).
 *
 * @property OutletRole $role
 * @property bool $is_active
 */
class OutletUser extends Pivot
{
    protected $table = 'outlet_user';

    public $incrementing = true;

    protected function casts(): array
    {
        return [
            'role' => OutletRole::class,
            'is_active' => 'boolean',
            'last_selected_at' => 'datetime',
        ];
    }
}
