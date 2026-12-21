<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOutlet;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Absensi kapster per hari. Semua kolom diisi AttendanceService (hasil pencocokan wajah + GPS), bukan input massal. */
class Attendance extends Model
{
    use BelongsToOutlet;

    protected $guarded = ['*'];

    protected function casts(): array
    {
        return [
            'work_date' => 'date',
            'check_in_at' => 'datetime',
            'check_out_at' => 'datetime',
            'check_in_score' => 'float',
            'check_out_score' => 'float',
        ];
    }

    public function barber(): BelongsTo
    {
        return $this->belongsTo(Barber::class)->withTrashed();
    }

    /** Lama kerja dalam menit (null bila belum pulang). */
    public function minutesWorked(): ?int
    {
        return $this->check_in_at && $this->check_out_at ? (int) $this->check_in_at->diffInMinutes($this->check_out_at) : null;
    }
}
