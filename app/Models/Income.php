<?php

namespace App\Models;

use App\Enums\IncomeKind;
use App\Enums\MoneySource;
use App\Models\Concerns\BelongsToOutlet;
use App\Support\FundSource;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Pemasukan di luar penjualan (modal / pendapatan lain). received_to, bank_account_id, bank_label,
 * user_id dan outlet_id diisi di controller (lewat FundSource), jadi tidak ada di fillable.
 */
class Income extends Model
{
    use BelongsToOutlet, SoftDeletes;

    protected $fillable = ['received_on', 'kind', 'amount', 'description'];

    protected static function booted(): void
    {
        static::restoring(fn (self $item) => $item->cash_at = FundSource::cashAtAfterRestore($item->cash_at, $item->deleted_at));
    }

    protected function casts(): array
    {
        return [
            'received_on' => 'date',
            'kind' => IncomeKind::class,
            'amount' => 'integer',
            'cash_at' => 'datetime', // kapan uangnya keluar/masuk laci (null = bukan dari kas)
            'received_to' => MoneySource::class,
        ];
    }

    /** Dipakai pesan standar MasterDataController ("Pemasukan X dihapus"). */
    protected function name(): Attribute
    {
        return Attribute::get(fn () => $this->description);
    }

    public function bankAccount(): BelongsTo
    {
        return $this->belongsTo(BankAccount::class)->withTrashed();
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
