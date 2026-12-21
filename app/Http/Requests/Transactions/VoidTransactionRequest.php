<?php

namespace App\Http\Requests\Transactions;

use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;

/** Alasan void wajib diisi. Hak akses dicek di route (can:transactions.void) & controller. */
class VoidTransactionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(Sanitizer::apply($this->all(), ['reason' => 'multiline']));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'min:5', 'max:500']];
    }

    public function attributes(): array
    {
        return ['reason' => 'alasan'];
    }

    public function messages(): array
    {
        return [
            'reason.required' => 'Tulis alasan pembatalan.',
            'reason.min' => 'Alasan terlalu singkat (minimal 5 huruf).',
        ];
    }
}
