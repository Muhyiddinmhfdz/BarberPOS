<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOutlet;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** Salinan katalog outlet yang pernah dikirim ke perangkat kasir. Lewat App\Services\SaleCatalogService. */
#[Fillable(['version', 'payload'])]
class CatalogSnapshot extends Model
{
    use BelongsToOutlet;

    protected function casts(): array
    {
        return [
            'payload' => 'array',
        ];
    }
}
