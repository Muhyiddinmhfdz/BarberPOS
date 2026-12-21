<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOutlet;
use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Produk yang dijual (pomade, shampoo, dll) milik satu outlet. */
/* stock tidak bisa diisi langsung: hanya lewat App\Services\StockService (pembelian, penjualan, penyesuaian). */
#[Fillable(['name', 'price', 'min_stock', 'cost', 'description', 'is_active'])]
class Product extends Model
{
    /** @use HasFactory<ProductFactory> */
    use BelongsToOutlet, HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return [
            'price' => 'integer',
            'stock' => 'integer',
            'min_stock' => 'integer',
            'cost' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    /** ok | low | out */
    public function stockStatus(): string
    {
        return match (true) {
            $this->stock <= 0 => 'out',
            $this->stock <= $this->min_stock => 'low',
            default => 'ok',
        };
    }
}
