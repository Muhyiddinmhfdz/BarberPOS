<?php

namespace App\Http\Requests\Cash;

use App\Support\Sanitizer;
use Illuminate\Validation\Rule;

class OpenCashRequest extends CashRequest
{
    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        if (is_array($this->input('offline'))) {
            $this->merge(['offline' => Sanitizer::apply($this->input('offline'), [
                'uuid' => 'text',
                'opened_at' => 'text',
                'cashier_id' => 'integer',
                'outlet_id' => 'integer',
            ])]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'opening_cash' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'notes' => ['nullable', 'string', 'max:255'],

            // Hanya diisi untuk kas yang dibuka di perangkat tanpa koneksi.
            'offline' => ['nullable', 'array'],
            'offline.uuid' => ['required_with:offline', 'uuid'],
            'offline.opened_at' => ['required_with:offline', 'date'],
            'offline.cashier_id' => ['required_with:offline', 'integer'],
            'offline.outlet_id' => ['required_with:offline', 'integer', Rule::in([currentOutlet()->id])],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['offline.outlet_id.in' => 'Kas ini milik outlet lain. Pindah ke outlet tersebut untuk mengirimnya.'];
    }
}
