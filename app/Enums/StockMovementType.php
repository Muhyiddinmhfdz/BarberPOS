<?php

namespace App\Enums;

/** Jenis pergerakan stok produk. */
enum StockMovementType: string
{
    case Sale = 'sale';
    case SaleVoid = 'sale_void';
    case Purchase = 'purchase';
    case PurchaseVoid = 'purchase_void';
    case AdjustIn = 'adjust_in';
    case AdjustOut = 'adjust_out';
    case Opname = 'opname';

    public function label(): string
    {
        return match ($this) {
            self::Sale => 'Terjual',
            self::SaleVoid => 'Batal jual',
            self::Purchase => 'Pembelian',
            self::PurchaseVoid => 'Batal beli',
            self::AdjustIn => 'Tambah manual',
            self::AdjustOut => 'Kurang manual',
            self::Opname => 'Stok opname',
        };
    }

    /** @return list<array{value: string, label: string}> */
    public static function options(): array
    {
        return array_map(fn (self $t) => ['value' => $t->value, 'label' => $t->label()], self::cases());
    }
}
