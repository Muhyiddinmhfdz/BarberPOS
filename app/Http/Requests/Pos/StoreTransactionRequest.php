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
        if (is_array($this->input('offline'))) {
            $this->merge(['offline' => Sanitizer::apply($this->input('offline'), [
                'number' => 'text',
                'sold_at' => 'text',
                'catalog_version' => 'text',
                'cashier_id' => 'integer',
                'outlet_id' => 'integer',
            ])]);
        }

        if (is_array($this->input('new_customer'))) {
            $customer = Sanitizer::apply($this->input('new_customer'), [
                'uuid' => 'text',
                'name' => 'text',
                'phone' => 'phone',
                'email' => 'email',
                'is_member' => 'boolean',
                'notes' => 'multiline',
            ]);

            // Penjualan yang sudah terjadi tidak boleh gagal hanya karena kontak pelanggan salah ketik.
            if ($this->filled('offline')) {
                $customer['phone'] = strlen($customer['phone'] ?? '') >= 8 ? $customer['phone'] : null;
                $customer['email'] = filter_var($customer['email'] ?? '', FILTER_VALIDATE_EMAIL) ?: null;
            }

            $this->merge(['new_customer' => $customer]);
        }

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
            // Transaksi offline boleh menyebut pelanggan yang dihapus setelah transaksi terjadi.
            'customer_id' => ['nullable', 'integer', Rule::exists('customers', 'id')->where('outlet_id', $outletId)
                ->when(! $this->filled('offline'), fn ($rule) => $rule->whereNull('deleted_at'))],
            // Pelanggan baru yang diisi di POS tanpa koneksi (dibuat bersama transaksinya).
            'new_customer' => ['nullable', 'array', 'prohibits:customer_id'],
            'new_customer.uuid' => ['required_with:new_customer', 'uuid'],
            'new_customer.name' => ['required_with:new_customer', 'string', 'max:100'],
            'new_customer.phone' => ['nullable', 'string', 'min:8', 'max:20'],
            'new_customer.email' => ['nullable', 'email', 'max:255'],
            'new_customer.is_member' => ['boolean'],
            'new_customer.notes' => ['nullable', 'string', 'max:1000'],

            // Hanya diisi untuk transaksi yang terjadi saat offline.
            'offline' => ['nullable', 'array'],
            'offline.number' => ['required_with:offline', 'string', 'max:40', 'regex:/^[A-Z0-9-]{1,20}-\d{8}-[A-Z0-9]{4}-\d{4,5}$/'],
            'offline.sold_at' => ['required_with:offline', 'date'],
            'offline.catalog_version' => ['required_with:offline', 'string', 'size:64'],
            'offline.cashier_id' => ['required_with:offline', 'integer'],
            'offline.outlet_id' => ['required_with:offline', 'integer', Rule::in([$outletId])],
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
            'new_customer.name' => 'nama pelanggan',
            'new_customer.phone' => 'nomor telepon pelanggan',
            'offline.number' => 'nomor struk offline',
            'offline.sold_at' => 'waktu transaksi',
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
            'offline.outlet_id.in' => 'Transaksi ini milik outlet lain. Pindah ke outlet tersebut untuk mengirimnya.',
            'items.required' => 'Keranjang masih kosong.',
            'items.min' => 'Keranjang masih kosong.',
            'payments.*.payment_method_id.distinct' => 'Metode bayar yang sama dipilih dua kali.',
        ];
    }
}
