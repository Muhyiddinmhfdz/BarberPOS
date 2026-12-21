<?php

namespace App\Support;

use App\Enums\MoneySource;
use App\Models\BankAccount;
use App\Models\CashSession;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Sumber dana untuk uang keluar (pengeluaran, pembayaran supplier): validasi, aturan kas laci, label & opsi form.
 * Semua data bank diambil dari outlet aktif (global scope), bukan dari browser.
 */
final class FundSource
{
    /** @return array<string, mixed> aturan validasi paid_from + bank_account_id */
    public static function rules(): array
    {
        return [
            'paid_from' => ['required', Rule::in(array_map(fn (MoneySource $s) => $s->value, MoneySource::selectable()))],
            'bank_account_id' => [
                'nullable', 'integer', 'required_if:paid_from,'.MoneySource::Bank->value,
                Rule::exists('bank_accounts', 'id')->where('outlet_id', currentOutlet()->id)->where('is_active', true)->whereNull('deleted_at'),
            ],
        ];
    }

    /** @return array<string, string> */
    public static function attributes(): array
    {
        return ['paid_from' => 'sumber dana', 'bank_account_id' => 'rekening bank'];
    }

    /** @return array<string, string> */
    public static function messages(): array
    {
        return ['bank_account_id.required_if' => 'Pilih rekening bank yang dipakai transfer.'];
    }

    /**
     * Kolom yang disimpan: paid_from, bank_account_id, bank_label.
     * Kas laci wajib sedang terbuka, kecuali data lama yang memang sudah dari kas laci (sedang diedit).
     *
     * @param  array<string, mixed>  $data  hasil validated()
     * @return array{paid_from: MoneySource, bank_account_id: int|null, bank_label: string|null}
     *
     * @throws ValidationException
     */
    public static function resolve(array $data, ?MoneySource $previous = null): array
    {
        $source = MoneySource::from($data['paid_from']);

        if ($source === MoneySource::CashDrawer && $previous !== MoneySource::CashDrawer && ! self::cashOpen()) {
            throw ValidationException::withMessages([
                'paid_from' => 'Kas laci sedang tutup. Buka kas dulu di menu Kas, atau pilih transfer bank / uang owner.',
            ]);
        }

        $bank = $source === MoneySource::Bank ? BankAccount::find($data['bank_account_id'] ?? null) : null;
        if ($source === MoneySource::Bank && ! $bank) {
            throw ValidationException::withMessages(['bank_account_id' => 'Rekening bank tidak ditemukan.']);
        }

        return ['paid_from' => $source, 'bank_account_id' => $bank?->id, 'bank_label' => $bank?->name];
    }

    /** "Kas laci", "Transfer · BCA 1234567890", "Uang owner". */
    public static function label(MoneySource $source, ?string $bankLabel, bool $short = true): string
    {
        $text = $short ? $source->short() : $source->label();

        return $source === MoneySource::Bank && $bankLabel ? "{$text} · {$bankLabel}" : $text;
    }

    public static function cashOpen(): bool
    {
        return CashSession::whereNull('closed_at')->exists();
    }

    /** Data untuk komponen SourcePicker. @return array<string, mixed> */
    public static function options(): array
    {
        return [
            'sources' => MoneySource::options(),
            'banks' => BankAccount::where('is_active', true)->orderBy('bank_name')->get()
                ->map(fn (BankAccount $b) => ['id' => $b->id, 'label' => $b->label()])->values(),
            'cash_open' => self::cashOpen(),
        ];
    }
}
