<?php

namespace App\Http\Requests\MasterData;

class BarberRequest extends MasterDataRequest
{
    protected function prepareForValidation(): void
    {
        $this->merge([
            'is_active' => $this->boolean('is_active'),
            'phone' => $this->normalizePhone($this->input('phone')),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100', $this->uniqueInOutlet('barbers', 'name', $this->route('barber'))],
            'phone' => ['nullable', 'string', 'min:8', 'max:20'],
            'commission_percent' => ['required', 'numeric', 'min:0', 'max:100', 'decimal:0,2'],
            'is_active' => ['boolean'],
        ];
    }
}
