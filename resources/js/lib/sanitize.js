/**
 * Pembersihan ringan di browser sebelum data dikirim (trim, buang karakter kontrol & tag).
 * Ini hanya kenyamanan; pembersihan & validasi yang menentukan tetap di server
 * (App\Support\Sanitizer + FormRequest), karena request bisa dikirim tanpa lewat form ini.
 */
const CONTROL = new RegExp('[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F\\u200B-\\u200F\\u2028\\u2029\\uFEFF]', 'g');

export function cleanText(value) {
    if (typeof value !== 'string') return value;
    return value.replace(/<[^>]*>/g, '').replace(CONTROL, '').trim();
}

/** Bersihkan semua string di objek form (satu tingkat). */
export function sanitize(data) {
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, cleanText(v)]));
}
