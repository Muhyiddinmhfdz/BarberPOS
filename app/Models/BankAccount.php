<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOutlet;
use Database\Factories\BankAccountFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Rekening bank outlet, tujuan pembayaran QRIS / transfer. */
#[Fillable(['bank_name', 'account_number', 'account_holder', 'is_active'])]
class BankAccount extends Model
{
    /** @use HasFactory<BankAccountFactory> */
    use BelongsToOutlet, HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function paymentMethods(): HasMany
    {
        return $this->hasMany(PaymentMethod::class);
    }

    /** Dipakai sebagai "nama" di pesan sukses, mis. "BCA 1234567890". */
    public function getNameAttribute(): string
    {
        return "{$this->bank_name} {$this->account_number}";
    }

    /** Teks lengkap untuk struk & POS, mis. "BCA 1234567890 a.n. Barber Karanganyar". */
    public function label(): string
    {
        return "{$this->bank_name} {$this->account_number} a.n. {$this->account_holder}";
    }
}
