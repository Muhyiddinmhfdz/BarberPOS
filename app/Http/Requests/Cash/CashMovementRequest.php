<?php

namespace App\Http\Requests\Cash;

class CashMovementRequest extends CashRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'type' => ['required', 'in:in,out'],
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'description' => ['required', 'string', 'max:255'],
        ];
    }
}
