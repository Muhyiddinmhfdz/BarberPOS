<?php

namespace App\Http\Requests\Pos;

use App\Enums\DiscountType;
use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Data keranjang dari layar POS. Hanya ID, jumlah, diskon dan nominal bayar yang dipakai;
 * nama & harga selalu diambil ulang dari database (lihat TransactionService).
 * Otorisasi lewat route (can:pos).
 */
class StoreTransactionRequest extends FormRequest
{
    public const MAX_ITEMS = 100;

    public const MAX_PAYMENTS = 5;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        // Diskon nominal = rupiah ("5.000" -> 5000), diskon persen = desimal ("12,5" -> 12.5).
        $discount = fn (array $row) => is_array($row) && array_key_exists('discount_value', $row) && ($row['discount_type'] ?? null) !== 'percent'
            ? [...$row, 'discount_value' => Sanitizer::integer($row['discount_value'])]
            : $row;

        $items = $this->input('items');
        $this->merge([
            ...$discount($this->only(['discount_type', 'discount_value'])),
            'items' => is_array($items) && array_is_list($items) ? array_map($discount, $items) : $items,
        ]);

        $this->merge([
            ...Sanitizer::apply($this->all(), [
                'uuid' => 'text',
                'customer_id' => 'integer',
                'discount_type' => 'text',
                'discount_value' => 'decimal',
                'notes' => 'multiline',
            ]),
            'items' => Sanitizer::each($this->input('items'), [
                'type' => 'text',
                'id' => 'integer',
                'quantity' => 'integer',
                'barber_id' => 'integer',
                'discount_type' => 'text',
                'discount_value' => 'decimal',
            ]),
            'payments' => Sanitizer::each($this->input('payments', []), [
                'payment_method_id' => 'integer',
                'amount' => 'integer',
                'reference' => 'text',
            ]),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $outletId = currentOutlet()->id;
        $discount = fn (string $prefix) => [
            "{$prefix}discount_type" => ['nullable', Rule::enum(DiscountType::class)],
            "{$prefix}discount_value" => [
                'nullable', 'numeric', 'min:0', 'decimal:0,2',
                "required_with:{$prefix}discount_type",
                'max:1000000000', // batas persen (100) & nominal (<= harga) dicek di TransactionService
            ],
        ];

        return [
            'uuid' => ['required', 'uuid'],
            'customer_id' => ['nullable', 'integer', Rule::exists('customers', 'id')->where('outlet_id', $outletId)->whereNull('deleted_at')],
            ...$discount(''),
            'notes' => ['nullable', 'string', 'max:500'],

            'items' => ['required', 'array', 'list', 'min:1', 'max:'.self::MAX_ITEMS],
            'items.*' => ['required', 'array'],
            'items.*.type' => ['required', Rule::in(['service', 'product'])],
            'items.*.id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:999'],
            'items.*.barber_id' => ['nullable', 'integer'],
            ...$discount('items.*.'),

            'payments' => ['present', 'array', 'list', 'max:'.self::MAX_PAYMENTS],
            'payments.*' => ['required', 'array'],
            'payments.*.payment_method_id' => ['required', 'integer', 'distinct'],
            'payments.*.amount' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'payments.*.reference' => ['nullable', 'string', 'max:100'],
        ];
    }

    public function attributes(): array
    {
        return [
            'customer_id' => 'pelanggan',
            'discount_value' => 'diskon',
            'items' => 'keranjang',
            'items.*.quantity' => 'jumlah',
            'items.*.discount_value' => 'diskon item',
            'payments' => 'pembayaran',
            'payments.*.payment_method_id' => 'metode bayar',
            'payments.*.amount' => 'nominal bayar',
            'payments.*.reference' => 'no. referensi',
            'notes' => 'catatan',
        ];
    }

    public function messages(): array
    {
        return [
            'items.required' => 'Keranjang masih kosong.',
            'items.min' => 'Keranjang masih kosong.',
            'payments.*.payment_method_id.distinct' => 'Metode bayar yang sama dipilih dua kali.',
        ];
    }
}
