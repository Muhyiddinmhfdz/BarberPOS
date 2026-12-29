<?php

namespace App\Support;

use App\Models\Outlet;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\TransactionPayment;
use Illuminate\Support\Arr;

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
        $transaction->loadMissing(['items', 'payments', 'cashier', 'voider', 'syncer', 'customer']);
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
            'customer_phone' => $transaction->customer?->phone,
            'share_url' => $transaction->share_token ? route('receipts.shared', $transaction->share_token) : null,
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
            // Terisi hanya untuk transaksi yang dibuat saat offline.
            'offline_number' => $transaction->offline_number,
            'synced_at' => $transaction->synced_at?->toIso8601String(),
            'synced_at_local' => $local($transaction->synced_at),
            'synced_by' => $transaction->syncer?->name,
            'sync_notes' => $transaction->sync_notes ?? [],
            'voided' => $transaction->isVoided(),
            'voided_at' => $transaction->voided_at?->toIso8601String(),
            'voided_at_local' => $local($transaction->voided_at),
            'voided_by' => $transaction->voider?->name,
            'void_reason' => $transaction->void_reason,
        ];
    }

    /**
     * Isi struk untuk halaman publik: hanya kolom yang memang untuk pelanggan (daftar putih),
     * tanpa nomor HP, catatan, referensi pembayaran, dan alasan void.
     *
     * @return array<string, mixed>
     */
    public static function forCustomer(Transaction $transaction, Outlet $outlet): array
    {
        $receipt = self::from($transaction, $outlet);

        return [
            ...Arr::only($receipt, [
                'number', 'paid_at_local', 'outlet', 'footer', 'cashier', 'customer', 'items', 'subtotal', 'item_discount',
                'discount_name', 'discount_amount', 'total', 'change_amount', 'voided',
            ]),
            'payments' => $receipt['payments']->map(fn (array $payment) => Arr::only($payment, ['name', 'amount'])),
        ];
    }
}
