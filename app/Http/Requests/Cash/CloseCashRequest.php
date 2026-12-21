<?php

namespace App\Http\Requests\Cash;

class CloseCashRequest extends CashRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'counted_cash' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'notes' => ['nullable', 'string', 'max:255'],
        ];
    }
}
