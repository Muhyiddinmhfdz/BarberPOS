<?php

namespace App\Enums;

/**
 * Sumber uang untuk pengeluaran & pembelian.
 * Hanya "kas laci" yang mengurangi uang tunai yang diharapkan saat tutup kas.
 */
enum MoneySource: string
{
    case CashDrawer = 'cash_drawer';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::CashDrawer => 'Kas laci (tunai)',
            self::Other => 'Di luar kas (transfer / uang owner)',
        };
    }

    public function short(): string
    {
        return match ($this) {
            self::CashDrawer => 'Kas laci',
            self::Other => 'Luar kas',
        };
    }

    /** @return list<array{value: string, label: string}> */
    public static function options(): array
    {
        return array_map(fn (self $s) => ['value' => $s->value, 'label' => $s->label()], self::cases());
    }
}
