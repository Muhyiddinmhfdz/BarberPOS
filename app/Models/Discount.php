<?php

namespace App\Models;

use App\Enums\DiscountScope;
use App\Enums\DiscountType;
use App\Models\Concerns\BelongsToOutlet;
use Database\Factories\DiscountFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Master diskon outlet, dipilih kasir di modal Bayar (per item atau per transaksi). */
#[Fillable(['name', 'type', 'value', 'scope', 'is_active'])]
class Discount extends Model
{
    /** @use HasFactory<DiscountFactory> */
    use BelongsToOutlet, HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return [
            'type' => DiscountType::class,
            'scope' => DiscountScope::class,
            'value' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    /** Potongan dalam rupiah untuk harga $base (tidak pernah melebihi $base). */
    public function apply(int $base): int
    {
        return $this->type->apply($base, $this->value);
    }

    /** "10%" atau "Rp 5.000". */
    public function valueLabel(): string
    {
        return $this->type->format($this->value);
    }
}
