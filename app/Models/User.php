<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Enums\OutletRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * #[Fillable] adalah cara Laravel 13 untuk mendeklarasikan
 * protected $fillable = ['name', 'username', 'email', 'password'];
 */
#[Fillable(['name', 'username', 'email', 'password'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed', // otomatis di-hash, tidak pernah plain text
        ];
    }

    /**
     * Aturan validasi username (login). Input harus sudah di-lowercase.
     *
     * @return array<int, mixed>
     */
    public static function usernameRules(?self $ignore = null): array
    {
        return [
            'required', 'string', 'min:3', 'max:30',
            'regex:/^[a-z0-9](?:[a-z0-9._]*[a-z0-9])?$/',
            Rule::unique(self::class, 'username')->ignore($ignore),
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function usernameMessages(): array
    {
        return [
            'username.regex' => 'Username hanya boleh huruf kecil, angka, titik, atau underscore, dan tidak diawali/diakhiri titik atau underscore.',
            'username.unique' => 'Username sudah dipakai.',
        ];
    }

    public static function normalizeUsername(mixed $value): string
    {
        return Str::lower(trim((string) $value));
    }

    /**
     * Semua membership outlet (aktif maupun nonaktif).
     */
    public function outlets(): BelongsToMany
    {
        return $this->belongsToMany(Outlet::class)
            ->using(OutletUser::class)
            ->withPivot(['id', 'role', 'is_active', 'last_selected_at'])
            ->withTimestamps();
    }

    /**
     * Outlet yang BOLEH dibuka user: membership aktif DAN outlet aktif.
     */
    public function accessibleOutlets(): BelongsToMany
    {
        return $this->outlets()
            ->wherePivot('is_active', true)
            ->where('outlets.is_active', true)
            ->orderBy('outlets.name');
    }

    /**
     * Outlet di mana user berstatus owner (membership aktif).
     */
    public function ownedOutlets(): BelongsToMany
    {
        return $this->outlets()
            ->wherePivot('is_active', true)
            ->wherePivot('role', OutletRole::Owner->value);
    }

    public function isOwnerOf(Outlet|int $outlet): bool
    {
        return $this->ownedOutlets()
            ->whereKey($outlet instanceof Outlet ? $outlet->getKey() : $outlet)
            ->exists();
    }

    public function isMemberOf(Outlet|int $outlet): bool
    {
        return $this->outlets()
            ->whereKey($outlet instanceof Outlet ? $outlet->getKey() : $outlet)
            ->exists();
    }
}
