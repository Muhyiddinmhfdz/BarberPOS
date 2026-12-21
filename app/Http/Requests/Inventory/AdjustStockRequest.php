<?php

namespace App\Http\Requests\Inventory;

use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;

/** Penyesuaian stok: tambah / kurang / opname (set ke hasil hitung fisik). */
class AdjustStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(Sanitizer::apply($this->all(), ['mode' => 'text', 'quantity' => 'integer', 'unit_cost' => 'integer', 'notes' => 'text']));
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'mode' => ['required', 'in:in,out,opname'],
            'quantity' => ['required', 'integer', $this->input('mode') === 'opname' ? 'min:0' : 'min:1', 'max:1000000'],
            'unit_cost' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'notes' => [$this->input('mode') === 'in' ? 'nullable' : 'required', 'string', 'max:255'],
        ];
    }

    public function attributes(): array
    {
        return ['mode' => 'jenis', 'quantity' => 'jumlah', 'unit_cost' => 'harga modal', 'notes' => 'keterangan'];
    }

    public function messages(): array
    {
        return ['notes.required' => 'Isi alasan (mis. rusak, hilang, hasil hitung ulang).'];
    }
}
