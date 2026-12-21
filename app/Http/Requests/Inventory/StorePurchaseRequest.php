<?php

namespace App\Http\Requests\Inventory;

use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePurchaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $clean = Sanitizer::apply($this->all(), ['supplier_id' => 'integer', 'purchased_on' => 'text', 'due_on' => 'text', 'notes' => 'multiline']);
        $clean['items'] = Sanitizer::each($this->input('items'), ['product_id' => 'integer', 'quantity' => 'integer', 'unit_cost' => 'integer']);
        $this->merge($clean);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $outlet = currentOutlet()->id;
        $today = now(config('pos.timezone'))->toDateString();

        return [
            'supplier_id' => ['nullable', 'integer', Rule::exists('suppliers', 'id')->where('outlet_id', $outlet)->whereNull('deleted_at')],
            'purchased_on' => ['required', 'date_format:Y-m-d', "before_or_equal:{$today}"],
            // Pembayaran dicatat terpisah; jatuh tempo opsional untuk pembelian tempo/hutang.
            'due_on' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:purchased_on'],
            'notes' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'distinct', Rule::exists('products', 'id')->where('outlet_id', $outlet)->whereNull('deleted_at')],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'items.*.unit_cost' => ['required', 'integer', 'min:0', 'max:100000000'],
        ];
    }

    public function attributes(): array
    {
        return [
            'supplier_id' => 'supplier',
            'purchased_on' => 'tanggal',
            'due_on' => 'jatuh tempo',
            'notes' => 'catatan',
            'items' => 'daftar produk',
            'items.*.product_id' => 'produk',
            'items.*.quantity' => 'jumlah',
            'items.*.unit_cost' => 'harga beli',
        ];
    }

    public function messages(): array
    {
        return [
            'items.required' => 'Tambahkan minimal satu produk.',
            'items.*.product_id.distinct' => 'Produk ini sudah ada di daftar. Ubah jumlahnya saja.',
            'purchased_on.before_or_equal' => 'Tanggal tidak boleh setelah hari ini.',
            'due_on.after_or_equal' => 'Jatuh tempo tidak boleh sebelum tanggal pembelian.',
        ];
    }
}
