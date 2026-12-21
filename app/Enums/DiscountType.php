<?php

namespace App\Enums;

/** Diskon bisa nominal rupiah atau persen. */
enum DiscountType: string
{
    case Amount = 'amount';
    case Percent = 'percent';

    /**
     * Besar potongan dalam rupiah, dibulatkan ke rupiah terdekat dan tidak melebihi $base.
     * Persen dihitung dengan bilangan bulat (basis poin) agar hasilnya sama persis
     * dengan perhitungan di layar POS (JavaScript).
     */
    public function apply(int $base, float|int|string|null $value): int
    {
        $value = (float) ($value ?? 0);

        $amount = match ($this) {
            self::Amount => (int) round($value),
            self::Percent => intdiv($base * (int) round($value * 100) + 5000, 10000),
        };

        return max(0, min($base, $amount));
    }
}
