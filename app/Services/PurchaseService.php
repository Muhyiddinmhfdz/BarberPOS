<?php

namespace App\Services;

use App\Enums\MoneySource;
use App\Enums\StockMovementType;
use App\Models\Outlet;
use App\Models\Purchase;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Pembelian produk dari supplier: stok bertambah dan HPP rata-rata diperbarui.
 * Nama produk & supplier diambil ulang dari database outlet aktif (bukan dari browser).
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
                'paid_from' => MoneySource::from($data['paid_from']),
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

            $locked->forceFill(['voided_at' => now(), 'voided_by' => $user->id, 'void_reason' => $reason])->save();

            $items = $locked->items()->get();
            $products = $this->stock->lock($items->pluck('product_id')->unique()->values()->all());
            foreach ($items as $item) {
                $this->stock->move($products->get($item->product_id), -$item->quantity, StockMovementType::PurchaseVoid, $locked, $locked->number, 'Batal: '.$reason, $item->unit_cost);
            }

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
