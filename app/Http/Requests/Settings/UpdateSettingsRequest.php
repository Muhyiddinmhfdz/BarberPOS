<?php

namespace App\Http\Requests\Settings;

use App\Enums\CommissionBase;
use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Setting outlet aktif (khusus owner, dicek di route). Kode outlet tidak bisa diubah di sini. */
class UpdateSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(Sanitizer::apply($this->all(), [
            'name' => 'text',
            'address' => 'multiline',
            'phone' => 'text',
            'email' => 'email',
            'receipt_header' => 'text',
            'receipt_footer' => 'multiline',
            'show_logo' => 'boolean',
            'require_cash_session' => 'boolean',
            'allow_negative_stock' => 'boolean',
            'commission_base' => 'text',
        ]));
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'address' => ['nullable', 'string', 'max:500'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+\-\s()]+$/'],
            'email' => ['nullable', 'email', 'max:255'],
            'receipt_header' => ['nullable', 'string', 'max:100'],
            'receipt_footer' => ['nullable', 'string', 'max:300'],
            'show_logo' => ['boolean'],
            'require_cash_session' => ['boolean'],
            'allow_negative_stock' => ['boolean'],
            'commission_base' => ['required', Rule::enum(CommissionBase::class)],
        ];
    }

    public function attributes(): array
    {
        return [
            'name' => 'nama outlet',
            'address' => 'alamat',
            'phone' => 'telepon',
            'receipt_header' => 'tagline struk',
            'receipt_footer' => 'pesan penutup struk',
            'commission_base' => 'dasar komisi',
        ];
    }

    public function messages(): array
    {
        return ['phone.regex' => 'Telepon hanya boleh angka, spasi, +, - dan tanda kurung.'];
    }
}
