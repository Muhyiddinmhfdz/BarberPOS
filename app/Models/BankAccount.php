<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOutlet;
use Database\Factories\BankAccountFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Akun kas & bank outlet (master "Kas & Bank").
 * - type bank: rekening (tujuan QRIS/transfer, sumber dana transfer);
 * - type cash: kas tunai laci (tanpa nomor rekening). Uang keluar dari akun kas = dari kas laci.
 * for_sales / for_purchases mengatur di mana akun boleh dipilih.
 */
#[Fillable(['type', 'bank_name', 'account_number', 'account_holder', 'for_sales', 'for_purchases', 'is_active'])]
class BankAccount extends Model
{
    /** @use HasFactory<BankAccountFactory> */
    use BelongsToOutlet, HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'for_sales' => 'boolean', 'for_purchases' => 'boolean'];
    }

    public function paymentMethods(): HasMany
    {
        return $this->hasMany(PaymentMethod::class);
    }

    public function isCash(): bool
    {
        return $this->type === 'cash';
    }

    /** Dipakai sebagai "nama" di pesan sukses, mis. "BCA 1234567890" atau "Kas". */
    public function getNameAttribute(): string
    {
        return $this->isCash() ? $this->bank_name : "{$this->bank_name} {$this->account_number}";
    }

    /** Teks lengkap untuk struk & POS, mis. "BCA 1234567890 a.n. Barber Karanganyar". */
    public function label(): string
    {
        return $this->isCash() ? $this->bank_name : "{$this->bank_name} {$this->account_number} a.n. {$this->account_holder}";
    }
}
