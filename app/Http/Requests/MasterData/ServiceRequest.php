<?php

namespace App\Http\Requests\MasterData;

class ServiceRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return ['name' => 'text', 'price' => 'integer', 'duration_minutes' => 'integer', 'description' => 'multiline', 'is_active' => 'boolean'];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100', $this->uniqueInOutlet('services', 'name', $this->route('service'))],
            'price' => ['required', 'integer', 'min:0', 'max:100000000'],
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:600'],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['boolean'],
        ];
    }
}
