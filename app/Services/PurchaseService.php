<?php

namespace App\Services;

use App\Enums\StockMovementType;
use App\Models\Outlet;
use App\Models\Purchase;
use App\Models\PurchasePayment;
use App\Models\Supplier;
use App\Models\User;
use App\Support\FundSource;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Pembelian produk dari supplier: stok bertambah dan HPP rata-rata diperbarui.
 * Nama produk & supplier diambil ulang dari database outlet aktif (bukan dari browser).
 *
 * Pembayaran dicatat terpisah (pay / voidPayment): bisa dicicil, sisa = hutang supplier.
 * purchases.paid_amount selalu = jumlah pembayaran yang tidak dibatalkan (dijaga di sini dengan lockForUpdate).
 */
class PurchaseService
{
    public function __construct(private CurrentOutletService $currentOutlet, private StockService $stock) {}

    /**
     * @param  array<string, mixed>  $data  hasil StorePurchaseRequest::validated()
     *
     * @throws ValidationException
     */
    public function create(array $data, User $user): Purchase
    {
        $supplier = isset($data['supplier_id']) ? Supplier::find($data['supplier_id']) : null;
        if (isset($data['supplier_id']) && ! $supplier) {
            throw ValidationException::withMessages(['supplier_id' => 'Supplier tidak ditemukan.']);
        }

        return DB::transaction(function () use ($data, $user, $supplier) {
            $products = $this->stock->lock(collect($data['items'])->pluck('product_id')->unique()->values()->all());

            $errors = [];
            foreach ($data['items'] as $i => $item) {
                $product = $products->get($item['product_id']);
                if (! $product || $product->trashed()) {
                    $errors["items.{$i}.product_id"] = 'Produk tidak ditemukan atau sudah dihapus.';
                }
            }
            if ($errors) {
                throw ValidationException::withMessages($errors);
            }

            $purchase = new Purchase;
            $purchase->forceFill([
                'number' => $this->nextNumber($this->currentOutlet->get()),
                'supplier_id' => $supplier?->id,
                'supplier_name' => $supplier?->name,
                'user_id' => $user->id,
                'purchased_on' => $data['purchased_on'],
                'total' => collect($data['items'])->sum(fn ($i) => $i['quantity'] * $i['unit_cost']),
                'paid_amount' => 0,
                'due_on' => $data['due_on'] ?? null,
                'notes' => $data['notes'] ?? null,
            ])->save();

            foreach ($data['items'] as $item) {
                $product = $products->get($item['product_id']);
                $purchase->items()->forceCreate([
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'quantity' => $item['quantity'],
                    'unit_cost' => $item['unit_cost'],
                    'subtotal' => $item['quantity'] * $item['unit_cost'],
                ]);
                $this->stock->receive($product, $item['quantity'], $item['unit_cost'], StockMovementType::Purchase, $purchase, $purchase->number, $supplier?->name);
            }

            return $purchase;
        });
    }

    /** Batalkan pembelian: stok dikurangi lagi (boleh minus jika barang sudah terjual). HPP tidak diubah. */
    public function void(Purchase $purchase, string $reason, User $user): Purchase
    {
        return DB::transaction(function () use ($purchase, $reason, $user) {
            $locked = Purchase::whereKey($purchase->id)->lockForUpdate()->firstOrFail();
            if ($locked->isVoided()) {
                abort(409, 'Pembelian ini sudah dibatalkan.');
            }
            if ($locked->paid_amount > 0) {
                abort(409, 'Pembelian ini sudah ada pembayarannya. Batalkan pembayarannya dulu, baru pembelian bisa dibatalkan.');
            }

            $locked->forceFill(['voided_at' => now(), 'voided_by' => $user->id, 'void_reason' => $reason])->save();

            $items = $locked->items()->get();
            $products = $this->stock->lock($items->pluck('product_id')->unique()->values()->all());
            foreach ($items as $item) {
                $this->stock->move($products->get($item->product_id), -$item->quantity, StockMovementType::PurchaseVoid, $locked, $locked->number, 'Batal: '.$reason, $item->unit_cost);
            }

            return $locked;
        });
    }

    /**
     * Catat pembayaran ke supplier (boleh sebagian / cicilan, tidak boleh melebihi sisa).
     *
     * @param  array{paid_on: string, amount: int, paid_from: string, bank_account_id?: int|null, notes?: string|null}  $data
     */
    public function pay(Purchase $purchase, array $data, User $user): PurchasePayment
    {
        $source = FundSource::resolve($data); // kas laci wajib terbuka, rekening bank milik outlet

        return DB::transaction(function () use ($purchase, $data, $user, $source) {
            $locked = Purchase::whereKey($purchase->id)->lockForUpdate()->firstOrFail();
            if ($locked->isVoided()) {
                abort(409, 'Pembelian ini sudah dibatalkan.');
            }
            $remaining = $locked->remaining();
            if ($remaining <= 0) {
                abort(409, 'Pembelian ini sudah lunas.');
            }
            if ($data['amount'] > $remaining) {
                throw ValidationException::withMessages(['amount' => 'Melebihi sisa tagihan (Rp '.number_format($remaining, 0, ',', '.').').']);
            }
            if ($data['paid_on'] < $locked->purchased_on->toDateString()) {
                throw ValidationException::withMessages(['paid_on' => 'Tanggal bayar tidak boleh sebelum tanggal pembelian.']);
            }

            $payment = new PurchasePayment;
            $payment->forceFill([
                'purchase_id' => $locked->id,
                'paid_on' => $data['paid_on'],
                'amount' => $data['amount'],
                ...$source,
                'notes' => $data['notes'] ?? null,
                'user_id' => $user->id,
            ])->save();

            $locked->forceFill(['paid_amount' => $locked->paid_amount + $data['amount']])->save();

            return $payment;
        });
    }

    /** Batalkan satu pembayaran: sisa tagihan kembali bertambah. Data tetap tersimpan dengan tanda batal. */
    public function voidPayment(PurchasePayment $payment, string $reason, User $user): PurchasePayment
    {
        return DB::transaction(function () use ($payment, $reason, $user) {
            $purchase = Purchase::whereKey($payment->purchase_id)->lockForUpdate()->firstOrFail();
            $locked = PurchasePayment::whereKey($payment->id)->lockForUpdate()->firstOrFail();
            if ($locked->isVoided()) {
                abort(409, 'Pembayaran ini sudah dibatalkan.');
            }

            $locked->forceFill(['voided_at' => now(), 'voided_by' => $user->id, 'void_reason' => $reason])->save();
            $purchase->forceFill(['paid_amount' => max(0, $purchase->paid_amount - $locked->amount)])->save();

            return $locked;
        });
    }

    /** PB-KRA001-20261222-001 (per outlet per hari). */
    private function nextNumber(Outlet $outlet): string
    {
        Outlet::whereKey($outlet->id)->lockForUpdate()->first();

        $prefix = 'PB-'.$outlet->code.'-'.now(config('pos.timezone'))->format('Ymd').'-';
        $last = Purchase::where('number', 'like', $prefix.'%')->orderByDesc('id')->value('number');
        $sequence = $last ? ((int) substr($last, strlen($prefix))) + 1 : 1;

        return $prefix.str_pad((string) $sequence, 3, '0', STR_PAD_LEFT);
    }
}
