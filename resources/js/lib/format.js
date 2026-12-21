/* Format angka untuk tampilan (Rupiah, persen). */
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

/** "20 Des 2026 14.30" */
export const formatDateTime = (iso) => (iso ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');

/** "2026-12-21" -> "21 Des 2026" (tanpa geser zona waktu). */
export function formatDate(ymd) {
    if (!ymd) return '-';
    const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
