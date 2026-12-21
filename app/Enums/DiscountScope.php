<?php

namespace App\Enums;

/** Diskon master berlaku untuk satu item (layanan/produk) atau untuk seluruh transaksi. */
enum DiscountScope: string
{
    case Item = 'item';
    case Transaction = 'transaction';

    public function label(): string
    {
        return match ($this) {
            self::Item => 'Per item',
            self::Transaction => 'Per transaksi',
        };
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(fn (self $s) => ['value' => $s->value, 'label' => $s->label()], self::cases());
    }
}
