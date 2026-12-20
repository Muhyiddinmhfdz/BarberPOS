<?php

namespace App\Http\Requests\MasterData;

use App\Support\Sanitizer;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Unique;

/**
 * Dasar validasi data master. Otorisasi dilakukan di route (can:<ability>).
 */
abstract class MasterDataRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Aturan sanitasi per field, dijalankan sebelum validasi.
     *
     * @return array<string, string> field => text|multiline|email|phone|integer|decimal|boolean
     */
    abstract protected function sanitizers(): array;

    /** Semua input dibersihkan dulu (lihat App\Support\Sanitizer), baru divalidasi. */
    final protected function prepareForValidation(): void
    {
        $this->merge(Sanitizer::apply($this->all(), $this->sanitizers()));
    }

    /**
     * Nilai harus unik DI OUTLET AKTIF saja (outlet lain boleh sama),
     * dan data yang sudah dihapus (soft delete) tidak dihitung.
     */
    protected function uniqueInOutlet(string $table, string $column, ?Model $ignore = null): Unique
    {
        return Rule::unique($table, $column)
            ->where('outlet_id', currentOutlet()->id)
            ->whereNull('deleted_at')
            ->ignore($ignore);
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => 'nama',
            'price' => 'harga',
            'duration_minutes' => 'durasi',
            'description' => 'deskripsi',
            'phone' => 'nomor telepon',
            'commission_percent' => 'komisi',
            'notes' => 'catatan',
        ];
    }
}
