<?php

namespace App\Http\Requests\MasterData;

use App\Enums\PaymentType;
use Illuminate\Validation\Rule;

class PaymentMethodRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return ['name' => 'text', 'type' => 'text', 'bank_account_id' => 'integer', 'is_active' => 'boolean'];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $bank = PaymentType::tryFrom((string) $this->input('type'))?->bankAccount() ?? 'optional';

        return [
            'name' => ['required', 'string', 'max:50', $this->uniqueInOutlet('payment_methods', 'name', $this->route('payment_method'))],
            'type' => ['required', Rule::enum(PaymentType::class)],
            'bank_account_id' => [
                match ($bank) {
                    'required' => 'required',
                    'prohibited' => 'prohibited',
                    default => 'nullable',
                },
                'integer',
                // Hanya rekening aktif milik outlet aktif.
                Rule::exists('bank_accounts', 'id')
                    ->where('outlet_id', currentOutlet()->id)
                    ->where('type', 'bank')
                    ->where('for_sales', true)
                    ->where('is_active', true)
                    ->whereNull('deleted_at'),
            ],
            'is_active' => ['boolean'],
        ];
    }

    public function attributes(): array
    {
        return [...parent::attributes(), 'type' => 'jenis', 'bank_account_id' => 'rekening bank'];
    }

    public function messages(): array
    {
        return [
            'bank_account_id.required' => 'Metode transfer wajib memilih rekening bank tujuan.',
            'bank_account_id.prohibited' => 'Metode tunai tidak memakai rekening bank.',
        ];
    }
}
