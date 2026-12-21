<?php

namespace App\Models;

use App\Enums\DiscountType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Baris transaksi (layanan/produk). Diakses lewat Transaction, yang sudah dibatasi outlet. */
class TransactionItem extends Model
{
    protected function casts(): array
    {
        return [
            'price' => 'integer',
            'quantity' => 'integer',
            'subtotal' => 'integer',
            'discount_type' => DiscountType::class,
            'discount_value' => 'float',
            'discount_amount' => 'integer',
            'total' => 'integer',
            'net_total' => 'integer',
            'barber_commission_percent' => 'float',
            'commission_amount' => 'integer',
            'cost' => 'integer',
        ];
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(Transaction::class);
    }
}
