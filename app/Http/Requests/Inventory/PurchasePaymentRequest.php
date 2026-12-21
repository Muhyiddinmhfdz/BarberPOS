<?php

namespace App\Http\Requests\Inventory;

use App\Support\FundSource;
use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;

/** Pembayaran ke supplier untuk satu pembelian. Batas sisa tagihan dicek di PurchaseService (dengan lock). */
class PurchasePaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(Sanitizer::apply($this->all(), ['paid_on' => 'text', 'amount' => 'integer', 'paid_from' => 'text', 'bank_account_id' => 'integer', 'notes' => 'multiline']));
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $today = now(config('pos.timezone'))->toDateString();

        return [
            'paid_on' => ['required', 'date_format:Y-m-d', "before_or_equal:{$today}"],
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000'],
            ...FundSource::rules(),
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function attributes(): array
    {
        return ['paid_on' => 'tanggal bayar', 'amount' => 'jumlah bayar', 'notes' => 'catatan', ...FundSource::attributes()];
    }

    public function messages(): array
    {
        return ['paid_on.before_or_equal' => 'Tanggal bayar tidak boleh setelah hari ini.', ...FundSource::messages()];
    }
}
