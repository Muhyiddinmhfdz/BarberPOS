<?php

namespace App\Http\Requests\MasterData;

class BankAccountRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return ['bank_name' => 'text', 'account_number' => 'digits', 'account_holder' => 'text', 'is_active' => 'boolean'];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'bank_name' => ['required', 'string', 'max:50'],
            'account_number' => [
                'required', 'string', 'min:5', 'max:30',
                // Rekening yang sama tidak boleh didaftarkan dua kali di outlet ini.
                $this->uniqueInOutlet('bank_accounts', 'account_number', $this->route('bank_account'))
                    ->where(fn ($q) => $q->where('bank_name', $this->input('bank_name'))),
            ],
            'account_holder' => ['required', 'string', 'max:100'],
            'is_active' => ['boolean'],
        ];
    }

    public function attributes(): array
    {
        return [
            ...parent::attributes(),
            'bank_name' => 'nama bank',
            'account_number' => 'nomor rekening',
            'account_holder' => 'atas nama',
        ];
    }

    public function messages(): array
    {
        return ['account_number.unique' => 'Rekening ini sudah terdaftar di outlet ini.'];
    }
}
