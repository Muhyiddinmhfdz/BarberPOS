<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Komisi satu baris transaksi di dalam sebuah pembayaran; negatif = potongan karena transaksinya di-void
 * setelah dibayar. Diakses lewat CommissionPayment, yang sudah dibatasi outlet.
 */
class CommissionPaymentItem extends Model
{
    public $timestamps = false;

    protected function casts(): array
    {
        return ['amount' => 'integer'];
    }

    public function transactionItem(): BelongsTo
    {
        return $this->belongsTo(TransactionItem::class);
    }
}
