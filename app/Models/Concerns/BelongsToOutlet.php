<?php

namespace App\Models\Concerns;

use App\Models\Outlet;
use App\Models\Scopes\OutletScope;
use App\Services\CurrentOutletService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/**
 * Pasang trait ini di SEMUA model bisnis (Transaction, Customer, Barber,
 * Service, Product, Stock, Expense, CashRegister, ...).
 *
 * - Semua query otomatis dibatasi ke outlet aktif (global scope).
 * - Route model binding ikut terbatasi -> ID milik outlet lain = 404.
 * - outlet_id diisi otomatis dari outlet aktif saat create;
 *   JANGAN masukkan outlet_id ke $fillable / #[Fillable].
 */
trait BelongsToOutlet
{
    public static function bootBelongsToOutlet(): void
    {
        static::addGlobalScope(new OutletScope);

        static::creating(function ($model) {
            $currentId = app(CurrentOutletService::class)->id();

            if ($model->outlet_id === null) {
                $model->outlet_id = $currentId
                    ?? throw new LogicException('Tidak ada outlet aktif untuk '.static::class.'.');
            }

            if ($currentId !== null && (int) $model->outlet_id !== $currentId) {
                throw new LogicException('Tidak boleh membuat data untuk outlet selain outlet aktif.');
            }
        });
    }

    public function outlet(): BelongsTo
    {
        return $this->belongsTo(Outlet::class);
    }

    /**
     * Query eksplisit untuk outlet tertentu (job, laporan konsolidasi owner, dll).
     * Pemanggil WAJIB sudah memastikan otorisasi atas outlet tersebut.
     */
    public function scopeForOutlet(Builder $query, Outlet|int $outlet): Builder
    {
        return $query->withoutGlobalScope(OutletScope::class)
            ->where($this->qualifyColumn('outlet_id'), $outlet instanceof Outlet ? $outlet->getKey() : $outlet);
    }
}
