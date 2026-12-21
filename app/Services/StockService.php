<?php

namespace App\Services;

use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\StockMovement;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

/**
 * Satu-satunya pintu perubahan stok produk. Setiap perubahan:
 * - mengunci baris produk (lockForUpdate) agar dua kasir tidak saling menimpa;
 * - mencatat kartu stok (stock_movements) lengkap dengan stok akhir.
 *
 * WAJIB dipanggil di dalam DB::transaction.
 */
class StockService
{
    /**
     * Kunci produk-produk yang akan diubah (urut id agar tidak deadlock).
     *
     * @param  list<int>  $ids
     * @return Collection<int, Product>
     */
    public function lock(array $ids): Collection
    {
        if ($ids === []) {
            return collect();
        }

        return Product::withTrashed()->whereKey($ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
    }

    /**
     * Ubah stok sebesar $quantity (+ masuk, - keluar).
     *
     * @param  bool  $allowNegative  false = tolak jika stok jadi minus
     *
     * @throws ValidationException
     */
    public function move(
        Product $product,
        int $quantity,
        StockMovementType $type,
        ?Model $reference = null,
        ?string $referenceNumber = null,
        ?string $notes = null,
        ?int $unitCost = null,
        bool $allowNegative = true,
        string $errorKey = 'quantity',
    ): StockMovement {
        $after = $product->stock + $quantity;

        if (! $allowNegative && $quantity < 0 && $after < 0) {
            throw ValidationException::withMessages([
                $errorKey => "Stok {$product->name} tidak cukup (tersisa {$product->stock}).",
            ]);
        }

        $product->forceFill(['stock' => $after])->save();

        return StockMovement::forceCreate([
            'outlet_id' => $product->outlet_id,
            'product_id' => $product->id,
            'type' => $type,
            'quantity' => $quantity,
            'stock_after' => $after,
            'unit_cost' => $unitCost ?? $product->cost,
            'reference_type' => $reference?->getMorphClass(),
            'reference_id' => $reference?->getKey(),
            'reference_number' => $referenceNumber,
            'notes' => $notes,
            'user_id' => Auth::id(),
        ]);
    }

    /**
     * Barang masuk dengan harga beli: perbarui HPP rata-rata tertimbang.
     * Stok minus dianggap 0 agar HPP tidak melonjak aneh.
     */
    public function receive(Product $product, int $quantity, int $unitCost, StockMovementType $type, ?Model $reference = null, ?string $referenceNumber = null, ?string $notes = null): StockMovement
    {
        $onHand = max(0, $product->stock);
        $product->cost = $onHand + $quantity > 0
            ? (int) round(($onHand * $product->cost + $quantity * $unitCost) / ($onHand + $quantity))
            : $unitCost;

        return $this->move($product, $quantity, $type, $reference, $referenceNumber, $notes, $unitCost);
    }
}
