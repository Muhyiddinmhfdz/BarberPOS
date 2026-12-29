<?php

namespace App\Models;

use App\Enums\DiscountType;
use App\Models\Concerns\BelongsToOutlet;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * Transaksi POS. Dibuat hanya lewat App\Services\TransactionService
 * (semua angka dihitung ulang di server), jadi tidak ada atribut fillable.
 */
class Transaction extends Model
{
    use BelongsToOutlet;

    protected static function booted(): void
    {
        // Kode acak untuk link struk digital; tidak bisa ditebak dari nomor atau id.
        static::creating(fn (self $transaction) => $transaction->share_token ??= Str::random(20));
    }

    protected function casts(): array
    {
        return [
            'subtotal' => 'integer',
            'item_discount' => 'integer',
            'discount_type' => DiscountType::class,
            'discount_value' => 'float',
            'discount_amount' => 'integer',
            'total' => 'integer',
            'paid_amount' => 'integer',
            'change_amount' => 'integer',
            'paid_at' => 'datetime',
            'voided_at' => 'datetime',
            'synced_at' => 'datetime',
            'sync_notes' => 'array',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(TransactionItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(TransactionPayment::class);
    }

    public function cashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    /** User yang membatalkan (void) transaksi ini. */
    public function voider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'voided_by');
    }

    /** User yang login saat transaksi offline ini dikirim ke server. */
    public function syncer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'synced_by');
    }

    public function isVoided(): bool
    {
        return $this->voided_at !== null;
    }
}
