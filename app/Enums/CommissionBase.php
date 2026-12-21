<?php

namespace App\Enums;

/** Dasar perhitungan komisi kapster (setting outlet). */
enum CommissionBase: string
{
    case Net = 'net';     // dari uang yang benar-benar dibayar (setelah semua diskon)
    case Gross = 'gross'; // dari harga normal layanan (diskon ditanggung outlet)

    public function label(): string
    {
        return match ($this) {
            self::Net => 'Setelah diskon (dari uang yang dibayar pelanggan)',
            self::Gross => 'Harga normal (diskon ditanggung outlet)',
        };
    }

    /** @return list<array{value: string, label: string}> */
    public static function options(): array
    {
        return array_map(fn (self $b) => ['value' => $b->value, 'label' => $b->label()], self::cases());
    }
}
