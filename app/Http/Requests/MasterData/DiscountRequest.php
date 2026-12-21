<?php

namespace App\Http\Requests\MasterData;

use App\Enums\DiscountScope;
use App\Enums\DiscountType;
use Illuminate\Validation\Rule;

class DiscountRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return [
            'name' => 'text',
            'type' => 'text',
            'scope' => 'text',
            // Nominal = rupiah bulat ("5.000" -> 5000), persen = desimal ("12,5" -> 12.5).
            'value' => $this->input('type') === DiscountType::Percent->value ? 'decimal' : 'integer',
            'is_active' => 'boolean',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $percent = $this->input('type') === DiscountType::Percent->value;

        return [
            'name' => ['required', 'string', 'max:100', $this->uniqueInOutlet('discounts', 'name', $this->route('discount'))],
            'type' => ['required', Rule::enum(DiscountType::class)],
            'value' => $percent
                ? ['required', 'numeric', 'gt:0', 'max:100', 'decimal:0,2']
                : ['required', 'integer', 'min:1', 'max:100000000'],
            'scope' => ['required', Rule::enum(DiscountScope::class)],
            'is_active' => ['boolean'],
        ];
    }

    public function attributes(): array
    {
        return [...parent::attributes(), 'type' => 'jenis', 'value' => 'nilai diskon', 'scope' => 'berlaku untuk'];
    }

    public function messages(): array
    {
        return ['value.max' => $this->input('type') === DiscountType::Percent->value ? 'Diskon persen maksimal 100%.' : 'Nilai diskon terlalu besar.'];
    }
}
