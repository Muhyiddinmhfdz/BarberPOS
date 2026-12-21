<?php

namespace App\Enums;

/** Diskon bisa nominal rupiah atau persen. */
enum DiscountType: string
{
    case Amount = 'amount';
    case Percent = 'percent';

    public function label(): string
    {
        return match ($this) {
            self::Amount => 'Nominal (Rp)',
            self::Percent => 'Persen (%)',
        };
    }

    /** "10%" atau "Rp 5.000". */
    public function format(float|int|string|null $value): string
    {
        $value = (float) ($value ?? 0);

        return match ($this) {
            self::Amount => 'Rp '.number_format($value, 0, ',', '.'),
            self::Percent => rtrim(rtrim(number_format($value, 2, ',', '.'), '0'), ',').'%',
        };
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(fn (self $t) => ['value' => $t->value, 'label' => $t->label()], self::cases());
    }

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
