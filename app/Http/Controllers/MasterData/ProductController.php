<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\ProductRequest;
use App\Models\Product;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;

class ProductController extends MasterDataController
{
    protected function model(): string
    {
        return Product::class;
    }

    protected function page(): string
    {
        return 'Products';
    }

    protected function routeName(): string
    {
        return 'products';
    }

    protected function label(): string
    {
        return 'Produk';
    }

    protected function sortable(): array
    {
        return ['name', 'price', 'stock', 'created_at', 'updated_at'];
    }

    protected function stats(): array
    {
        $avg = (int) round((float) Product::where('is_active', true)->avg('price'));

        return [...parent::stats(), ['label' => 'Rata-rata harga', 'value' => 'Rp '.number_format($avg, 0, ',', '.'), 'tone' => 'sky', 'hint' => 'Produk aktif']];
    }

    protected function searchColumns(): array
    {
        return ['name', 'description'];
    }

    /** @param  Product  $item */
    protected function present(Model $item): array
    {
        return [...$item->only(['id', 'name', 'price', 'stock', 'min_stock', 'cost', 'description', 'is_active']), 'stock_status' => $item->stockStatus()];
    }

    public function store(ProductRequest $request): JsonResponse
    {
        return $this->storeItem($request->productData());
    }

    public function update(ProductRequest $request, Product $product): JsonResponse
    {
        return $this->updateItem($product, $request->productData());
    }

    public function destroy(Product $product): JsonResponse
    {
        return $this->destroyItem($product);
    }

    public function toggle(Product $product): JsonResponse
    {
        return $this->toggleItem($product);
    }

    public function restore(Product $product): JsonResponse
    {
        return $this->restoreItem($product);
    }
}
