<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOutlet;
use Database\Factories\BarberFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Barber (tukang cukur) yang bekerja di satu outlet. */
#[Fillable(['name', 'phone', 'commission_percent', 'is_active'])]
class Barber extends Model
{
    /** @use HasFactory<BarberFactory> */
    use BelongsToOutlet, HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return [
            'commission_percent' => 'float',
            'is_active' => 'boolean',
        ];
    }

    /** Sampel wajah untuk absensi (lihat AttendanceService). */
    public function faces(): HasMany
    {
        return $this->hasMany(BarberFace::class);
    }
}
