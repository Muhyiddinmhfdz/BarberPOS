<?php

namespace App\Support;

/**
 * Membersihkan input SEBELUM divalidasi (dipanggil dari FormRequest::prepareForValidation).
 *
 * Tujuannya merapikan & menolak isi berbahaya: tag HTML/script dibuang, karakter kontrol
 * dibuang, spasi dirapikan, angka "Rp 35.000" jadi 35000, nomor HP "+62 812-..." jadi "0812...".
 * Validasi tetap dijalankan setelahnya, dan output di React tetap di-escape otomatis.
 *
 * Nilai yang bukan teks/angka (mis. array yang disisipkan) selalu jadi null,
 * sehingga ditolak oleh aturan "required"/"string" berikutnya.
 */
class Sanitizer
{
    /** Teks satu baris: nama, email, dll. */
    public static function text(mixed $value): ?string
    {
        if (! is_scalar($value)) {
            return null;
        }

        $value = strip_tags((string) $value);
        $value = preg_replace('/[\p{Cc}\p{Cf}]+/u', ' ', $value) ?? '';   // karakter kontrol & tak terlihat
        $value = preg_replace('/\s+/u', ' ', $value) ?? '';

        return self::nullIfEmpty(trim($value));
    }

    /** Teks beberapa baris (deskripsi, catatan): baris baru dipertahankan, maks 2 baris kosong. */
    public static function multiline(mixed $value): ?string
    {
        if (! is_scalar($value)) {
            return null;
        }

        $value = str_replace(["\r\n", "\r"], "\n", strip_tags((string) $value));
        $value = preg_replace('/[^\P{Cc}\n]+|\p{Cf}+/u', ' ', $value) ?? '';
        $value = preg_replace('/[^\S\n]+/u', ' ', $value) ?? '';
        $value = preg_replace('/ *\n */', "\n", $value) ?? '';
        $value = preg_replace('/\n{3,}/', "\n\n", $value) ?? '';

        return self::nullIfEmpty(trim($value));
    }

    public static function email(mixed $value): ?string
    {
        $value = self::text($value);

        return $value === null ? null : mb_strtolower(str_replace(' ', '', $value));
    }

    /** Nomor HP Indonesia: hanya angka, awalan +62 / 62 diubah jadi 0. */
    public static function phone(mixed $value): ?string
    {
        $value = self::text($value);

        if ($value === null) {
            return null;
        }

        $hasPlus = str_starts_with($value, '+');
        $digits = preg_replace('/\D/', '', $value) ?? '';

        if (str_starts_with($digits, '62') && ($hasPlus || str_starts_with($digits, '628'))) {
            $digits = '0'.substr($digits, 2);
        }

        return self::nullIfEmpty($digits);
    }

    /** Hanya angka, nol di depan tetap ada (mis. nomor rekening "0123-456 789" -> "0123456789"). */
    public static function digits(mixed $value): ?string
    {
        $value = self::text($value);

        return $value === null ? null : self::nullIfEmpty(preg_replace('/\D/', '', $value) ?? '');
    }

    /**
     * Bilangan bulat dari input bebas: "Rp 35.000" -> 35000, "30 menit" -> 30.
     * Tanda minus tetap dibaca agar ditolak oleh aturan min:0 / min:1.
     */
    public static function integer(mixed $value): ?int
    {
        if (is_int($value)) {
            return $value;
        }
        if (is_float($value)) {
            return (int) round($value);
        }

        $text = self::text($value);
        if ($text === null) {
            return null;
        }

        $digits = preg_replace('/\D/', '', $text) ?? '';
        if ($digits === '') {
            return null;
        }

        $number = (int) substr($digits, 0, 15); // cegah overflow

        return str_starts_with(ltrim($text), '-') ? -$number : $number;
    }

    /** Angka desimal: "40,5" atau "40.5" -> "40.5" (string, agar aturan decimal:0,2 tetap bisa mengecek). */
    public static function decimal(mixed $value): ?string
    {
        if (is_int($value) || is_float($value)) {
            return (string) $value;
        }

        $text = self::text($value);
        if ($text === null) {
            return null;
        }

        // Teks yang bukan angka dibiarkan apa adanya supaya ditolak aturan "numeric".
        return str_replace([',', ' ', '%'], ['.', '', ''], $text);
    }

    public static function boolean(mixed $value): bool
    {
        return filter_var($value, FILTER_VALIDATE_BOOLEAN);
    }

    /**
     * Terapkan aturan ke data input.
     *
     * @param  array<string, mixed>  $input
     * @param  array<string, string>  $rules  field => nama method (text, multiline, email, phone, digits, integer, decimal, boolean)
     * @return array<string, mixed> hanya field yang ada di $rules dan dikirim user (boolean selalu diisi)
     */
    public static function apply(array $input, array $rules): array
    {
        $clean = [];

        foreach ($rules as $field => $rule) {
            if (! array_key_exists($field, $input) && $rule !== 'boolean') {
                continue;
            }

            $clean[$field] = self::{$rule}($input[$field] ?? null);
        }

        return $clean;
    }

    /**
     * Terapkan aturan ke setiap baris daftar (mis. item keranjang). Nilai yang bukan
     * daftar dibiarkan apa adanya agar ditolak aturan validasi "array".
     *
     * @param  array<string, string>  $rules
     */
    public static function each(mixed $rows, array $rules): mixed
    {
        if (! is_array($rows) || ! array_is_list($rows)) {
            return $rows;
        }

        return array_map(fn ($row) => is_array($row) ? self::apply($row, $rules) : $row, $rows);
    }

    private static function nullIfEmpty(string $value): ?string
    {
        return $value === '' ? null : $value;
    }
}
