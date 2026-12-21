<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\SupplierRequest;
use App\Models\Purchase;
use App\Models\Supplier;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;

class SupplierController extends MasterDataController
{
    protected function model(): string
    {
        return Supplier::class;
    }

    protected function page(): string
    {
        return 'Suppliers';
    }

    protected function routeName(): string
    {
        return 'suppliers';
    }

    protected function label(): string
    {
        return 'Supplier';
    }

    protected function searchColumns(): array
    {
        return ['name', 'phone', 'address'];
    }

    protected function stats(): array
    {
        [$total, $active] = [parent::stats()[0], parent::stats()[1]];
        $spent = (int) Purchase::whereNull('voided_at')->where('purchased_on', '>=', now(config('pos.timezone'))->startOfMonth()->toDateString())->sum('total');

        return [
            $total,
            [...$active, 'hint' => 'Bisa dipilih saat pembelian'],
            ['label' => 'Pembelian bulan ini', 'value' => 'Rp '.number_format($spent, 0, ',', '.'), 'tone' => 'sky', 'hint' => 'Semua supplier'],
        ];
    }

    /** @param  Supplier  $item */
    protected function present(Model $item): array
    {
        return $item->only(['id', 'name', 'phone', 'address', 'notes', 'is_active']);
    }

    public function store(SupplierRequest $request): JsonResponse
    {
        return $this->storeItem($request->validated());
    }

    public function update(SupplierRequest $request, Supplier $supplier): JsonResponse
    {
        return $this->updateItem($supplier, $request->validated());
    }

    public function destroy(Supplier $supplier): JsonResponse
    {
        return $this->destroyItem($supplier);
    }

    public function toggle(Supplier $supplier): JsonResponse
    {
        return $this->toggleItem($supplier);
    }

    public function restore(Supplier $supplier): JsonResponse
    {
        return $this->restoreItem($supplier);
    }
}
