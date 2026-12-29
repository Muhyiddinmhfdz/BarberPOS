/*
 * Utilitas tanggal "YYYY-MM-DD" (string), dihitung di UTC agar tidak bergeser karena zona waktu browser.
 * "Hari ini" selalu dikirim server (zona waktu outlet), bukan dari jam perangkat.
 */

const pad = (n) => String(n).padStart(2, '0');

export const toYmd = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/** "2026-12-21" -> [2026, 11, 21] (bulan 0-11). */
export const parseYmd = (ymd) => {
    const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
    return [y, m - 1, d];
};

export const isYmd = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Tambah/kurangi n hari. */
export const shiftDays = (ymd, days) => {
    const [y, m, d] = parseYmd(ymd);
    return toYmd(y, m, d + days);
};

export const startOfMonth = (ymd) => `${ymd.slice(0, 8)}01`;

export const endOfMonth = (ymd) => {
    const [y, m] = parseYmd(ymd);
    return toYmd(y, m + 1, 0);
};

export const monthKey = (y, m) => `${y}-${pad(m + 1)}`;

export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

/** "21 Desember 2026" (format tanggal di seluruh tabel, filter & detail). */
export const fullDate = (ymd, withYear = true) => {
    const [y, m, d] = parseYmd(ymd);
    return `${d} ${MONTHS[m]}${withYear ? ` ${y}` : ''}`;
};

/** "21 Des": hanya untuk label grafik yang sempit. */
export const shortDate = (ymd) => {
    const [, m, d] = parseYmd(ymd);
    return `${d} ${MONTHS_SHORT[m]}`;
};

/** "1 – 21 Desember 2026", "28 November – 3 Desember 2026", "21 Desember 2026". */
export function rangeLabel(from, to) {
    if (from && !to) return `Sejak ${fullDate(from)}`;
    if (!from && to) return `Sampai ${fullDate(to)}`;
    if (from === to) return fullDate(from);
    const [fy, fm, fd] = parseYmd(from);
    const [ty, tm] = parseYmd(to);
    if (fy === ty && fm === tm) return `${fd} – ${fullDate(to)}`;
    if (fy === ty) return `${fullDate(from, false)} – ${fullDate(to)}`;
    return `${fullDate(from)} – ${fullDate(to)}`;
}

/** Pilihan cepat untuk filter rentang tanggal. */
export function datePresets(today) {
    const lastMonth = shiftDays(startOfMonth(today), -1);
    return [
        { label: 'Hari ini', from: today, to: today },
        { label: 'Kemarin', from: shiftDays(today, -1), to: shiftDays(today, -1) },
        { label: '7 hari terakhir', from: shiftDays(today, -6), to: today },
        { label: '30 hari terakhir', from: shiftDays(today, -29), to: today },
        { label: 'Bulan ini', from: startOfMonth(today), to: today },
        { label: 'Bulan lalu', from: startOfMonth(lastMonth), to: lastMonth },
        { label: 'Semua waktu', from: null, to: null },
    ];
}
