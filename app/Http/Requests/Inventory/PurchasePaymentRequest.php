<?php

namespace App\Http\Requests\Inventory;

use App\Enums\MoneySource;
use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Pembayaran ke supplier untuk satu pembelian. Batas sisa tagihan dicek di PurchaseService (dengan lock). */
class PurchasePaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(Sanitizer::apply($this->all(), ['paid_on' => 'text', 'amount' => 'integer', 'paid_from' => 'text', 'notes' => 'multiline']));
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $today = now(config('pos.timezone'))->toDateString();

        return [
            'paid_on' => ['required', 'date_format:Y-m-d', "before_or_equal:{$today}"],
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'paid_from' => ['required', Rule::enum(MoneySource::class)],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function attributes(): array
    {
        return ['paid_on' => 'tanggal bayar', 'amount' => 'jumlah bayar', 'paid_from' => 'sumber dana', 'notes' => 'catatan'];
    }

    public function messages(): array
    {
        return ['paid_on.before_or_equal' => 'Tanggal bayar tidak boleh setelah hari ini.'];
    }
}
