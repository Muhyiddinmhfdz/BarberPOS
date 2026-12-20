<?php

namespace App\Http\Requests;

use App\Models\Outlet;
use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validasi data outlet: dipakai di create-first dan Management > Outlet.
 * Otorisasi dilakukan di controller/policy.
 */
class OutletRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $clean = Sanitizer::apply($this->all(), [
            'name' => 'text',
            'code' => 'text',
            'address' => 'multiline',
            'phone' => 'text',
            'email' => 'email',
            'is_active' => 'boolean',
        ]);
        $clean['code'] = strtoupper(str_replace(' ', '', (string) ($clean['code'] ?? '')));

        $this->merge($clean);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Outlet|null $outlet */
        $outlet = $this->route('outlet');

        return [
            'name' => ['required', 'string', 'max:100'],
            // Unik juga terhadap outlet yang sudah soft-deleted.
            'code' => [
                'required', 'string', 'min:3', 'max:20', 'regex:/^[A-Z0-9\-]+$/',
                Rule::unique(Outlet::class, 'code')->ignore($outlet),
            ],
            'address' => ['nullable', 'string', 'max:500'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+\-\s()]+$/'],
            'email' => ['nullable', 'email', 'max:255'],
            'is_active' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'code.regex' => 'Kode outlet hanya boleh huruf, angka, dan tanda minus.',
            'code.unique' => 'Kode outlet sudah dipakai.',
            'phone.regex' => 'Nomor telepon tidak valid.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => 'nama outlet',
            'code' => 'kode outlet',
            'address' => 'alamat',
            'phone' => 'nomor telepon',
        ];
    }
}
