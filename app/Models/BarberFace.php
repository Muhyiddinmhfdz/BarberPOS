<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOutlet;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Satu sampel "sidik wajah" kapster (vektor 128 angka). Diisi lewat AttendanceService, bukan input massal. */
class BarberFace extends Model
{
    use BelongsToOutlet;

    protected $guarded = ['*'];

    protected function casts(): array
    {
        return [
            'descriptor' => 'array',
            'consent_at' => 'datetime',
        ];
    }

    public function barber(): BelongsTo
    {
        return $this->belongsTo(Barber::class);
    }
}
