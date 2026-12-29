<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOutlet;
use Database\Factories\CustomerFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Pelanggan / member sebuah outlet. */
#[Fillable(['name', 'phone', 'email', 'is_member', 'notes'])]
class Customer extends Model
{
    /** @use HasFactory<CustomerFactory> */
    use BelongsToOutlet, HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return [
            'is_member' => 'boolean',
        ];
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }
}
