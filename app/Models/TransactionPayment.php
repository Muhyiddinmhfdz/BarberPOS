<?php

namespace App\Models;

use App\Enums\PaymentType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Satu pembayaran dalam transaksi (split = lebih dari satu baris). */
class TransactionPayment extends Model
{
    protected function casts(): array
    {
        return [
            'type' => PaymentType::class,
            'amount' => 'integer',
        ];
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(Transaction::class);
    }
}
