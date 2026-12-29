/* Format angka & waktu untuk tampilan. Semua jam ditampilkan WIB, apa pun zona waktu perangkatnya. */

/** Sama dengan config('pos.timezone') di server. Jangan memakai toLocale*String tanpa zona ini. */
export const TIMEZONE = 'Asia/Jakarta';

const inWib = (options) => {
    const formatter = new Intl.DateTimeFormat('id-ID', { ...options, timeZone: TIMEZONE });
    return (value) => (value ? formatter.format(new Date(value)) : '-');
};

const rupiah = new Intl.NumberFormat('id-ID');

export const formatRupiah = (value) => `Rp ${rupiah.format(Number(value) || 0)}`;

export const formatNumber = (value) => rupiah.format(Number(value) || 0);

export const formatPercent = (value) => `${Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;

const relative = new Intl.RelativeTimeFormat('id-ID', { numeric: 'auto' });

/** "3 hari lalu", "kemarin", "baru saja". */
export function timeAgo(iso) {
    if (!iso) return '-';
    const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
    const units = [
        ['year', 31536000],
        ['month', 2592000],
        ['week', 604800],
        ['day', 86400],
        ['hour', 3600],
        ['minute', 60],
    ];
    for (const [unit, size] of units) {
        if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
    }
    return 'baru saja';
}

/** "20 Desember 2026" */
export const formatDate = inWib({ day: 'numeric', month: 'long', year: 'numeric' });

/** "14.30" */
export const formatTime = inWib({ hour: '2-digit', minute: '2-digit' });

/** "20 Desember 2026 14.30" (digabung sendiri: Intl menyisipkan kata "pukul"). */
export const formatDateTime = (value) => (value ? `${formatDate(value)} ${formatTime(value)}` : '-');

/** "20 Desember" */
export const formatDayMonth = inWib({ day: 'numeric', month: 'long' });

/** "Minggu, 20 Desember 2026" */
export const formatLongDate = inWib({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Tanggal WIB "2026-12-20" dari waktu apa pun (default sekarang). */
export const wibDate = (value = Date.now()) => {
    const parts = Object.fromEntries(ymd.formatToParts(new Date(value)).map((p) => [p.type, p.value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
};
