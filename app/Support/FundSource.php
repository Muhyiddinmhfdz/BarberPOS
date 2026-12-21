<?php

namespace App\Support;

use App\Enums\MoneySource;
use App\Models\BankAccount;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Sumber dana untuk uang keluar (pengeluaran, pembayaran supplier): selalu salah satu rekening di master
 * Rekening Bank outlet aktif. Disimpan paid_from = bank + bank_account_id + salinan bank_label.
 * Nilai lama (kas laci / uang owner / di luar kas) tetap terbaca untuk data lama, tapi tidak bisa dipilih lagi.
 */
final class FundSource
{
    /** @return array<string, mixed> */
    public static function rules(): array
    {
        return [
            'bank_account_id' => [
                'required', 'integer',
                Rule::exists('bank_accounts', 'id')->where('outlet_id', currentOutlet()->id)->where('is_active', true)->whereNull('deleted_at'),
            ],
        ];
    }

    /** @return array<string, string> */
    public static function attributes(): array
    {
        return ['bank_account_id' => 'rekening bank'];
    }

    /** @return array<string, string> */
    public static function messages(): array
    {
        return [
            'bank_account_id.required' => 'Pilih rekening bank sumber dana.',
            'bank_account_id.exists' => 'Rekening bank tidak ditemukan atau sudah tidak aktif.',
        ];
    }

    /**
     * @param  array<string, mixed>  $data  hasil validated()
     * @return array{paid_from: MoneySource, bank_account_id: int, bank_label: string}
     *
     * @throws ValidationException
     */
    public static function resolve(array $data): array
    {
        $bank = BankAccount::find($data['bank_account_id'] ?? null);
        if (! $bank) {
            throw ValidationException::withMessages(['bank_account_id' => 'Rekening bank tidak ditemukan.']);
        }

        return ['paid_from' => MoneySource::Bank, 'bank_account_id' => $bank->id, 'bank_label' => $bank->name];
    }

    /** "BCA 1230000010"; data lama: "Kas laci", "Uang owner", "Di luar kas". */
    public static function label(MoneySource $source, ?string $bankLabel): string
    {
        return $source === MoneySource::Bank && $bankLabel ? $bankLabel : $source->label();
    }

    /** Rekening aktif outlet untuk form. @return list<array{id: int, bank: string, number: string, holder: string, label: string}> */
    public static function banks(): array
    {
        return BankAccount::where('is_active', true)->orderBy('bank_name')->orderBy('account_number')->get()
            ->map(fn (BankAccount $b) => ['id' => $b->id, 'bank' => $b->bank_name, 'number' => $b->account_number, 'holder' => $b->account_holder, 'label' => $b->name])
            ->values()->all();
    }
}
