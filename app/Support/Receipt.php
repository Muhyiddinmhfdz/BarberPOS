<?php

namespace App\Support;

use App\Models\Outlet;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\TransactionPayment;

/**
 * Data struk (JSON) untuk ditampilkan / dicetak: dipakai setelah bayar di POS
 * dan untuk cetak ulang dari Riwayat Transaksi. Semua isi diambil dari salinan
 * (snapshot) di transaksi, jadi struk lama tidak berubah walau data master diedit.
 */
class Receipt
{
    /** @return array<string, mixed> */
    public static function from(Transaction $transaction, Outlet $outlet): array
    {
        $transaction->loadMissing(['items', 'payments', 'cashier', 'voider']);
        $local = fn ($time) => $time?->timezone(config('pos.timezone'))->format('d/m/Y H:i');

        return [
            'id' => $transaction->id,
            'uuid' => $transaction->uuid,
            'number' => $transaction->number,
            'paid_at' => $transaction->paid_at->toIso8601String(),
            'paid_at_local' => $local($transaction->paid_at),
            'outlet' => [
                'name' => $outlet->name,
                'address' => $outlet->address,
                'phone' => $outlet->phone,
                'header' => $outlet->setting('receipt_header'),
                'logo_url' => $outlet->setting('show_logo') ? $outlet->logoUrl() : null,
            ],
            'footer' => $outlet->setting('receipt_footer'),
            'cashier' => $transaction->cashier?->name,
            'customer' => $transaction->customer_name,
            'items' => $transaction->items->map(fn (TransactionItem $i) => [
                'type' => $i->item_type,
                'name' => $i->name,
                'price' => $i->price,
                'quantity' => $i->quantity,
                'subtotal' => $i->subtotal,
                'discount_name' => $i->discount_name,
                'discount_amount' => $i->discount_amount,
                'total' => $i->total,
                'barber' => $i->barber_name,
            ])->values(),
            'subtotal' => $transaction->subtotal,
            'item_discount' => $transaction->item_discount,
            'discount_name' => $transaction->discount_name,
            'discount_amount' => $transaction->discount_amount,
            'total' => $transaction->total,
            'payments' => $transaction->payments->map(fn (TransactionPayment $p) => [
                'name' => $p->method_name,
                'type' => $p->type->value,
                'bank_account' => $p->bank_account,
                'amount' => $p->amount,
                'reference' => $p->reference,
            ])->values(),
            'paid_amount' => $transaction->paid_amount,
            'change_amount' => $transaction->change_amount,
            'notes' => $transaction->notes,
            'voided' => $transaction->isVoided(),
            'voided_at_local' => $local($transaction->voided_at),
            'voided_by' => $transaction->voider?->name,
            'void_reason' => $transaction->void_reason,
        ];
    }
}
