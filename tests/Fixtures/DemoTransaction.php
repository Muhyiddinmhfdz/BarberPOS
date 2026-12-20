<?php

namespace Tests\Fixtures;

use App\Models\Concerns\BelongsToOutlet;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Model bisnis tiruan khusus test, untuk membuktikan isolasi data per outlet
 * tanpa membangun modul transaksi yang sebenarnya.
 */
#[Fillable(['code'])]
class DemoTransaction extends Model
{
    use BelongsToOutlet;

    protected $table = 'demo_transactions';
}
