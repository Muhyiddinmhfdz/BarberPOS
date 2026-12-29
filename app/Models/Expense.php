<?php

namespace App\Models;

use App\Enums\MoneySource;
use App\Models\Concerns\BelongsToOutlet;
use App\Support\FundSource;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Pengeluaran operasional. expense_category_id, category_name, user_id dan outlet_id
 * diisi di controller (bukan dari input), jadi tidak ada di fillable.
 */
class Expense extends Model
{
    use BelongsToOutlet, SoftDeletes;

    protected $fillable = ['spent_on', 'amount', 'description']; // paid_from + bank: lewat FundSource::resolve()

    protected static function booted(): void
    {
        static::restoring(fn (self $item) => $item->cash_at = FundSource::cashAtAfterRestore($item->cash_at, $item->deleted_at));
    }

    protected function casts(): array
    {
        return [
            'spent_on' => 'date',
            'amount' => 'integer',
            'cash_at' => 'datetime', // kapan uangnya keluar/masuk laci (null = bukan dari kas)
            'paid_from' => MoneySource::class,
        ];
    }

    /** Dipakai pesan standar MasterDataController ("Pengeluaran X dihapus"). */
    protected function name(): Attribute
    {
        return Attribute::get(fn () => $this->description);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(ExpenseCategory::class, 'expense_category_id')->withTrashed();
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
