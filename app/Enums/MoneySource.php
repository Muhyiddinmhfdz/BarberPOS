<?php

namespace App\Enums;

/**
 * Sumber uang untuk pengeluaran & pembayaran supplier.
 * - cash_drawer: uang tunai laci kasir → mengurangi "kas seharusnya" di sesi kas yang terbuka (wajib kas terbuka);
 * - bank: transfer dari rekening bank outlet (rekening dipilih & disimpan);
 * - owner: uang pribadi owner;
 * - other: data lama sebelum ada pilihan bank/owner (tidak bisa dipilih lagi).
 */
enum MoneySource: string
{
    case CashDrawer = 'cash_drawer';
    case Bank = 'bank';
    case Owner = 'owner';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::CashDrawer => 'Kas laci (tunai)',
            self::Bank => 'Transfer rekening bank',
            self::Owner => 'Uang owner',
            self::Other => 'Di luar kas',
        };
    }

    public function short(): string
    {
        return match ($this) {
            self::CashDrawer => 'Kas laci',
            self::Bank => 'Transfer',
            self::Owner => 'Uang owner',
            self::Other => 'Luar kas',
        };
    }

    /** @return list<self> */
    public static function selectable(): array
    {
        return [self::CashDrawer, self::Bank, self::Owner];
    }

    /** @return list<array{value: string, label: string}> */
    public static function options(): array
    {
        return array_map(fn (self $s) => ['value' => $s->value, 'label' => $s->label()], self::selectable());
    }
}
