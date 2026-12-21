<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOutlet;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Pembelian produk dari supplier (stok masuk). Dibuat hanya lewat App\Services\PurchaseService. */
class Purchase extends Model
{
    use BelongsToOutlet;

    protected function casts(): array
    {
        return [
            'purchased_on' => 'date',
            'total' => 'integer',
            'paid_amount' => 'integer',
            'due_on' => 'date',
            'voided_at' => 'datetime',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(PurchaseItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(PurchasePayment::class);
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class)->withTrashed();
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function voider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'voided_by');
    }

    public function isVoided(): bool
    {
        return $this->voided_at !== null;
    }

    /** Sisa yang belum dibayar ke supplier (hutang). */
    public function remaining(): int
    {
        return $this->isVoided() ? 0 : max(0, $this->total - $this->paid_amount);
    }

    /** unpaid | partial | paid */
    public function paymentStatus(): string
    {
        return match (true) {
            $this->paid_amount <= 0 && $this->total > 0 => 'unpaid',
            $this->paid_amount < $this->total => 'partial',
            default => 'paid',
        };
    }

    public static function paymentStatusLabel(string $status): string
    {
        return ['unpaid' => 'Belum bayar', 'partial' => 'Sebagian', 'paid' => 'Lunas'][$status] ?? $status;
    }
}
