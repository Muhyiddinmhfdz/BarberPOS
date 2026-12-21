<?php

namespace App\Http\Requests\MasterData;

use Illuminate\Validation\Rule;

/** Akun kas & bank. Akun kas cukup nama; akun bank wajib nomor rekening & atas nama. */
class BankAccountRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return [
            'type' => 'text', 'bank_name' => 'text', 'account_number' => 'digits', 'account_holder' => 'text',
            'for_sales' => 'boolean', 'for_purchases' => 'boolean', 'is_active' => 'boolean',
        ];
    }

    private function isCash(): bool
    {
        return $this->input('type') === 'cash';
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $ignore = $this->route('bank_account');

        return [
            'type' => ['sometimes', Rule::in(['bank', 'cash'])], // tanpa jenis = rekening bank (klien lama)
            'bank_name' => [
                'required', 'string', 'max:50',
                // Nama akun kas tidak boleh kembar di outlet ini.
                ...($this->isCash() ? [$this->uniqueInOutlet('bank_accounts', 'bank_name', $ignore)->where('type', 'cash')] : []),
            ],
            'account_number' => $this->isCash() ? ['nullable'] : [
                'required', 'string', 'min:5', 'max:30',
                // Rekening yang sama tidak boleh didaftarkan dua kali di outlet ini.
                $this->uniqueInOutlet('bank_accounts', 'account_number', $ignore)->where(fn ($q) => $q->where('bank_name', $this->input('bank_name'))),
            ],
            'account_holder' => $this->isCash() ? ['nullable'] : ['required', 'string', 'max:100'],
            'for_sales' => ['boolean'],
            'for_purchases' => ['boolean'],
            'is_active' => ['boolean'],
        ];
    }

    /** Data yang disimpan: akun kas tidak menyimpan nomor rekening / atas nama. @return array<string, mixed> */
    public function accountData(): array
    {
        $data = $this->validated();
        $data['type'] ??= 'bank';
        if ($data['type'] === 'cash') {
            $data['account_number'] = null;
            $data['account_holder'] = null;
        }

        return $data;
    }

    public function attributes(): array
    {
        return [
            ...parent::attributes(),
            'type' => 'jenis akun',
            'bank_name' => $this->isCash() ? 'nama akun' : 'nama bank',
            'account_number' => 'nomor rekening',
            'account_holder' => 'atas nama',
        ];
    }

    public function messages(): array
    {
        return [
            'account_number.unique' => 'Rekening ini sudah terdaftar di outlet ini.',
            'bank_name.unique' => 'Akun kas dengan nama ini sudah ada.',
        ];
    }
}
