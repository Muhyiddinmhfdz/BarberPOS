<?php

namespace App\Http\Requests\MasterData;

class SupplierRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return ['name' => 'text', 'phone' => 'phone', 'address' => 'multiline', 'notes' => 'multiline', 'is_active' => 'boolean'];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100', $this->uniqueInOutlet('suppliers', 'name', $this->route('supplier'))],
            'phone' => ['nullable', 'string', 'min:8', 'max:20'],
            'address' => ['nullable', 'string', 'max:500'],
            'notes' => ['nullable', 'string', 'max:500'],
            'is_active' => ['boolean'],
        ];
    }
}
