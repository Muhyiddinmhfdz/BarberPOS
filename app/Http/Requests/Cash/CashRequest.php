<?php

namespace App\Http\Requests\Cash;

use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;

/** Dasar form kas: nominal + catatan dibersihkan dulu, baru divalidasi. */
abstract class CashRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(Sanitizer::apply($this->all(), [
            'opening_cash' => 'integer', 'counted_cash' => 'integer', 'amount' => 'integer',
            'type' => 'text', 'description' => 'text', 'notes' => 'text',
        ]));
    }

    public function attributes(): array
    {
        return [
            'opening_cash' => 'modal awal',
            'counted_cash' => 'uang di laci',
            'amount' => 'nominal',
            'type' => 'jenis',
            'description' => 'keterangan',
            'notes' => 'catatan',
        ];
    }
}
