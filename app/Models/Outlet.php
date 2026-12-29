<?php

namespace App\Models;

use App\Enums\OutletRole;
use Database\Factories\OutletFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property-read OutletUser|null $pivot
 */
#[Fillable(['name', 'code', 'address', 'phone', 'email', 'is_active'])]
class Outlet extends Model
{
    /** @use HasFactory<OutletFactory> */
    use HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'settings' => 'array',
        ];
    }

    /** Nilai default setting outlet (dipakai jika belum pernah disimpan). */
    public const SETTING_DEFAULTS = [
        'receipt_header' => null,                          // tagline di bawah nama outlet pada struk
        'receipt_footer' => 'Terima kasih atas kunjungan Anda',
        'show_logo' => true,                               // logo di struk layar/browser
        'require_cash_session' => true,                    // POS wajib buka kas (isi modal awal) dulu
        'allow_negative_stock' => true,                    // boleh jual walau stok tercatat habis
        'commission_base' => 'net',                        // App\Enums\CommissionBase
        'attendance_lat' => null,                          // titik outlet untuk absensi (GPS)
        'attendance_lng' => null,
        'attendance_radius' => 100,                        // meter dari titik outlet
    ];

    /** Satu setting outlet (atau default-nya). */
    public function setting(string $key): mixed
    {
        // allSettings, bukan "??": nilai yang sengaja dikosongkan (null) tidak boleh kembali ke default.
        return $this->allSettings()[$key] ?? null;
    }

    /** @return array<string, mixed> semua setting (default + yang tersimpan) */
    public function allSettings(): array
    {
        return array_merge(self::SETTING_DEFAULTS, array_intersect_key($this->settings ?? [], self::SETTING_DEFAULTS));
    }

    public function logoUrl(): ?string
    {
        return $this->logo_path ? asset('storage/'.$this->logo_path) : null;
    }

    /**
     * Kode outlet selalu disimpan uppercase tanpa spasi di tepi.
     */
    protected function code(): Attribute
    {
        return Attribute::make(
            set: fn (string $value) => strtoupper(trim($value)),
        );
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)
            ->using(OutletUser::class)
            ->withPivot(['id', 'role', 'is_active', 'last_selected_at'])
            ->withTimestamps();
    }

    public function activeUsers(): BelongsToMany
    {
        return $this->users()->wherePivot('is_active', true);
    }

    public function owners(): BelongsToMany
    {
        return $this->activeUsers()->wherePivot('role', OutletRole::Owner->value);
    }

    #[Scope]
    protected function active(Builder $query): void
    {
        $query->where('is_active', true);
    }
}
