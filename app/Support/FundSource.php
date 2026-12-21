<?php

namespace App\Support;

use App\Enums\MoneySource;
use App\Models\BankAccount;
use App\Models\CashSession;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Sumber dana uang keluar (pengeluaran, pembayaran supplier) / tujuan uang masuk (pemasukan): salah satu akun di master Kas & Bank
 * (aktif, milik outlet, ditandai "untuk pembelian"). Disimpan bank_account_id + salinan bank_label, dan
 * paid_from = cash_drawer (akun jenis kas → memotong kas laci, wajib kas terbuka) atau bank.
 * Nilai lama (uang owner / di luar kas) tetap terbaca untuk data lama.
 */
final class FundSource
{
    /**
     * @param  bool  $incoming  uang masuk (pemasukan): semua akun aktif boleh, tidak perlu tanda "untuk pembelian"
     * @return array<string, mixed>
     */
    public static function rules(bool $incoming = false): array
    {
        $exists = Rule::exists('bank_accounts', 'id')->where('outlet_id', currentOutlet()->id)->where('is_active', true)->whereNull('deleted_at');

        return ['bank_account_id' => ['required', 'integer', $incoming ? $exists : $exists->where('for_purchases', true)]];
    }

    /** @return array<string, string> */
    public static function attributes(): array
    {
        return ['bank_account_id' => 'rekening bank'];
    }

    /** @return array<string, string> */
    public static function messages(bool $incoming = false): array
    {
        return $incoming ? [
            'bank_account_id.required' => 'Pilih akun kas / bank tujuan uang masuk.',
            'bank_account_id.exists' => 'Akun tidak ditemukan atau tidak aktif.',
        ] : [
            'bank_account_id.required' => 'Pilih akun kas / bank sumber dana.',
            'bank_account_id.exists' => 'Akun tidak ditemukan, tidak aktif, atau tidak diizinkan untuk pembelian.',
        ];
    }

    /**
     * @param  array<string, mixed>  $data  hasil validated()
     * @param  int|null  $previousAccountId  akun lama saat mengedit (catatan lama dari kas tetap boleh diedit walau kas tutup)
     * @return array{paid_from: MoneySource, bank_account_id: int, bank_label: string}
     *
     * @throws ValidationException
     */
    public static function resolve(array $data, ?int $previousAccountId = null, bool $incoming = false): array
    {
        $account = BankAccount::find($data['bank_account_id'] ?? null);
        if (! $account) {
            throw ValidationException::withMessages(['bank_account_id' => 'Akun tidak ditemukan.']);
        }
        if ($account->isCash() && $account->id !== $previousAccountId && ! self::cashOpen()) {
            $verb = $incoming ? 'menerima uang ke' : 'bayar dari';
            throw ValidationException::withMessages([
                'bank_account_id' => "Kas laci sedang tutup. Buka kas dulu di menu Kas untuk {$verb} {$account->name}, atau pilih rekening bank.",
            ]);
        }

        return [
            'paid_from' => $account->isCash() ? MoneySource::CashDrawer : MoneySource::Bank,
            'bank_account_id' => $account->id,
            'bank_label' => $account->name,
        ];
    }

    public static function cashOpen(): bool
    {
        return CashSession::whereNull('closed_at')->exists();
    }

    /** "BCA 1230000010", "Kas"; data lama tanpa akun: "Kas laci", "Uang owner", "Di luar kas". */
    public static function label(MoneySource $source, ?string $bankLabel): string
    {
        return $bankLabel ?: $source->label();
    }

    /**
     * Akun untuk form "Dibayar dari" (aktif & untuk pembelian) atau "Masuk ke" ($incoming: semua akun aktif).
     * Akun kas hanya tersedia bila kas laci terbuka.
     *
     * @return list<array<string, mixed>>
     */
    public static function banks(bool $incoming = false): array
    {
        $cashOpen = self::cashOpen();

        return BankAccount::where('is_active', true)->when(! $incoming, fn ($q) => $q->where('for_purchases', true))
            ->orderByRaw("CASE WHEN type = 'cash' THEN 0 ELSE 1 END")->orderBy('bank_name')->orderBy('account_number')->get()
            ->map(fn (BankAccount $b) => [
                'id' => $b->id,
                'type' => $b->type,
                'bank' => $b->bank_name,
                'number' => $b->account_number,
                'holder' => $b->account_holder,
                'label' => $b->name,
                'available' => ! $b->isCash() || $cashOpen,
            ])
            ->values()->all();
    }
}
