<?php

namespace App\Models;

use App\Enums\OutletRole;
use Database\Factories\OutletFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property-read OutletUser|null $pivot
 */
#[Fillable(['name', 'code', 'address', 'phone', 'email', 'is_active'])]
class Outlet extends Model
{
    /** @use HasFactory<OutletFactory> */
    use HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    /**
     * Kode outlet selalu disimpan uppercase tanpa spasi di tepi.
     */
    protected function code(): Attribute
    {
        return Attribute::make(
            set: fn (string $value) => strtoupper(trim($value)),
        );
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)
            ->using(OutletUser::class)
            ->withPivot(['id', 'role', 'is_active', 'last_selected_at'])
            ->withTimestamps();
    }

    public function activeUsers(): BelongsToMany
    {
        return $this->users()->wherePivot('is_active', true);
    }

    public function owners(): BelongsToMany
    {
        return $this->activeUsers()->wherePivot('role', OutletRole::Owner->value);
    }

    #[Scope]
    protected function active(Builder $query): void
    {
        $query->where('is_active', true);
    }
}
