<?php

namespace App\Http\Requests\MasterData;

class CustomerRequest extends MasterDataRequest
{
    protected function prepareForValidation(): void
    {
        $this->merge([
            'is_member' => $this->boolean('is_member'),
            'phone' => $this->normalizePhone($this->input('phone')),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            // Nomor HP dipakai untuk mencari pelanggan di kasir, jadi unik per outlet.
            'phone' => ['nullable', 'string', 'min:8', 'max:20', $this->uniqueInOutlet('customers', 'phone', $this->route('customer'))],
            'email' => ['nullable', 'email', 'max:255'],
            'is_member' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['phone.unique' => 'Nomor telepon sudah terdaftar untuk pelanggan lain di outlet ini.'];
    }
}
