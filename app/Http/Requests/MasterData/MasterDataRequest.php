<?php

namespace App\Http\Requests\MasterData;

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

    /** Nomor HP: buang spasi/tanda baca kecuali "+" di depan. */
    protected function normalizePhone(mixed $phone): ?string
    {
        $phone = preg_replace('/(?!^\+)[^\d]/', '', trim((string) $phone));

        return $phone === '' ? null : $phone;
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
