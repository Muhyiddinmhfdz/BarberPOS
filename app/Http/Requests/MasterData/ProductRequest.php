<?php

namespace App\Http\Requests\MasterData;

class ProductRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return ['name' => 'text', 'price' => 'integer', 'min_stock' => 'integer', 'cost' => 'integer', 'description' => 'multiline', 'is_active' => 'boolean'];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100', $this->uniqueInOutlet('products', 'name', $this->route('product'))],
            'price' => ['required', 'integer', 'min:0', 'max:100000000'],
            'min_stock' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'cost' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['boolean'],
        ];
    }

    /** @return array<string, mixed> stok minimum & harga modal kosong = 0 */
    public function productData(): array
    {
        $data = $this->validated();
        $data['min_stock'] ??= 0;
        $data['cost'] ??= 0;

        return $data;
    }
}
