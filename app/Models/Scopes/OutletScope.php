<?php

namespace App\Models\Scopes;

use App\Services\CurrentOutletService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

/**
 * Membatasi query model bisnis ke outlet aktif.
 *
 * FAIL-CLOSED: jika tidak ada outlet aktif (mis. di queue/console),
 * query tidak mengembalikan data apa pun. Untuk kebutuhan lintas outlet,
 * gunakan scope forOutlet() secara eksplisit.
 */
class OutletScope implements Scope
{
    public function apply(Builder $builder, Model $model): void
    {
        $outletId = app(CurrentOutletService::class)->id();

        if ($outletId === null) {
            $builder->whereRaw('1 = 0');

            return;
        }

        $builder->where($model->qualifyColumn('outlet_id'), $outletId);
    }
}
