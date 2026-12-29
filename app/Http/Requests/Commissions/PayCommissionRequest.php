<?php

namespace App\Http\Requests\Commissions;

use App\Support\FundSource;
use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;

/** Pembayaran komisi satu kapster untuk satu periode. Jumlahnya dihitung ulang di CommissionService (dengan lock). */
class PayCommissionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(Sanitizer::apply($this->all(), [
            'from' => 'text', 'to' => 'text', 'paid_on' => 'text', 'amount' => 'integer', 'bank_account_id' => 'integer', 'notes' => 'multiline',
        ]));
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $today = now(config('pos.timezone'))->toDateString();

        return [
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from', "before_or_equal:{$today}"],
            'amount' => ['required', 'integer', 'min:1'],
            'paid_on' => ['required', 'date_format:Y-m-d', "before_or_equal:{$today}"],
            ...FundSource::rules(),
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function attributes(): array
    {
        return ['from' => 'awal periode', 'to' => 'akhir periode', 'amount' => 'jumlah komisi', 'paid_on' => 'tanggal bayar', 'notes' => 'catatan', ...FundSource::attributes()];
    }

    public function messages(): array
    {
        return [
            'to.before_or_equal' => 'Akhir periode tidak boleh setelah hari ini.',
            'paid_on.before_or_equal' => 'Tanggal bayar tidak boleh setelah hari ini.',
            ...FundSource::messages(),
        ];
    }
}
