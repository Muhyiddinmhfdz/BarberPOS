<?php

namespace App\Enums;

/**
 * Jenis pembayaran. Setiap metode pembayaran (master) memiliki satu jenis.
 * Hanya tunai yang boleh lebih bayar (ada kembalian).
 */
enum PaymentType: string
{
    case Cash = 'cash';
    case Qris = 'qris';
    case Transfer = 'transfer';

    public function label(): string
    {
        return match ($this) {
            self::Cash => 'Tunai',
            self::Qris => 'QRIS',
            self::Transfer => 'Transfer',
        };
    }

    /** Transfer wajib terhubung ke rekening bank; tunai tidak boleh. */
    public function bankAccount(): string
    {
        return match ($this) {
            self::Cash => 'prohibited',
            self::Qris => 'optional',
            self::Transfer => 'required',
        };
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(fn (self $t) => ['value' => $t->value, 'label' => $t->label()], self::cases());
    }
}
