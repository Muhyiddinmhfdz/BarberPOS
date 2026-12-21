<?php

namespace App\Http\Requests\Pos;

use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Data keranjang dari layar POS. Hanya ID (item, kapster, diskon master), jumlah dan nominal bayar yang dipakai;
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
        $this->merge([
            ...Sanitizer::apply($this->all(), [
                'uuid' => 'text',
                'customer_id' => 'integer',
                'discount_id' => 'integer',
                'notes' => 'multiline',
            ]),
            'items' => Sanitizer::each($this->input('items'), [
                'type' => 'text',
                'id' => 'integer',
                'quantity' => 'integer',
                'barber_id' => 'integer',
                'discount_id' => 'integer',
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

        return [
            'uuid' => ['required', 'uuid'],
            'customer_id' => ['nullable', 'integer', Rule::exists('customers', 'id')->where('outlet_id', $outletId)->whereNull('deleted_at')],
            // Diskon hanya dari master (aktif, outlet aktif, jenis yang cocok): dicek di TransactionService.
            'discount_id' => ['nullable', 'integer'],
            'notes' => ['nullable', 'string', 'max:500'],

            'items' => ['required', 'array', 'list', 'min:1', 'max:'.self::MAX_ITEMS],
            'items.*' => ['required', 'array'],
            'items.*.type' => ['required', Rule::in(['service', 'product'])],
            'items.*.id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:999'],
            'items.*.barber_id' => ['nullable', 'integer'],
            'items.*.discount_id' => ['nullable', 'integer'],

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
            'discount_id' => 'diskon',
            'items' => 'keranjang',
            'items.*.quantity' => 'jumlah',
            'items.*.discount_id' => 'diskon item',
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
