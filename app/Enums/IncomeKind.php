<?php

namespace App\Enums;

/**
 * Jenis pemasukan di luar penjualan POS.
 * - capital: modal awal / setoran owner → menambah uang, BUKAN laba (tidak masuk laba rugi);
 * - other: pendapatan lain (sewa tempat, jual barang bekas, dll) → menambah laba bersih.
 */
enum IncomeKind: string
{
    case Capital = 'capital';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Capital => 'Modal / setoran owner',
            self::Other => 'Pendapatan lain',
        };
    }

    public function hint(): string
    {
        return match ($this) {
            self::Capital => 'Modal awal atau tambahan modal. Tidak dihitung sebagai laba.',
            self::Other => 'Di luar penjualan POS (mis. sewa kursi, jual barang bekas). Menambah laba bersih.',
        };
    }

    /** @return list<array{value: string, label: string, hint: string}> */
    public static function options(): array
    {
        return array_map(fn (self $k) => ['value' => $k->value, 'label' => $k->label(), 'hint' => $k->hint()], self::cases());
    }
}
