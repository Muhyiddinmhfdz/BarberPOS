<?php

namespace App\Http\Requests\Cash;

class OpenCashRequest extends CashRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'opening_cash' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'notes' => ['nullable', 'string', 'max:255'],
        ];
    }
}
