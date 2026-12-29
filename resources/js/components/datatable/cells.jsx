/* Isi sel yang sering dipakai di DataTable. */
import { cx } from '../ui';
import { formatDate, formatDateTime, timeAgo } from '../../lib/format';

/** Tandai teks yang cocok dengan kata kunci pencarian. */
export function Highlight({ text, query }) {
    if (!text) return null;
    if (!query) return text;
    const i = text.toLowerCase().indexOf(query.toLowerCase());
    if (i === -1) return text;
    return (
        <>
            {text.slice(0, i)}
            <mark className="rounded bg-amber-200/70 px-0.5 text-inherit">{text.slice(i, i + query.length)}</mark>
            {text.slice(i + query.length)}
        </>
    );
}

const AVATAR_COLORS = ['bg-amber-100 text-amber-800', 'bg-sky-100 text-sky-800', 'bg-emerald-100 text-emerald-800', 'bg-rose-100 text-rose-800', 'bg-violet-100 text-violet-800'];

export function Avatar({ name, id = 0 }) {
    const initials = (name || '?')
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase();
    return (
        <span className={cx('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold', AVATAR_COLORS[id % AVATAR_COLORS.length])}>
            {initials}
        </span>
    );
}

/** Judul baris: nama (+ highlight) dan keterangan kecil di bawahnya. */
export function TitleCell({ item, ctx, subtitle, avatar = false }) {
    return (
        <div className="flex min-w-0 items-center gap-3">
            {avatar && <Avatar name={item.name} id={item.id} />}
            <div className="min-w-0">
                <p className={cx('truncate font-medium', ctx.trashed ? 'text-slate-500 line-through decoration-slate-300' : 'text-slate-900')}>
                    <Highlight text={item.name} query={ctx.search} />
                </p>
                {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
            </div>
        </div>
    );
}

/** Saklar aktif/nonaktif; jadi badge biasa kalau tidak bisa diubah (tab Terhapus). */
export function StatusToggle({ item, ctx }) {
    if (!ctx.canToggle) {
        return (
            <span className={cx('inline-flex items-center gap-1.5 text-xs font-medium', item.is_active ? 'text-emerald-700' : 'text-slate-500')}>
                <span className={cx('h-1.5 w-1.5 rounded-full', item.is_active ? 'bg-emerald-500' : 'bg-slate-400')} />
                {item.is_active ? 'Aktif' : 'Nonaktif'}
            </span>
        );
    }

    return (
        <button
            type="button"
            role="switch"
            aria-checked={item.is_active}
            onClick={() => ctx.toggle(item)}
            disabled={ctx.busyId === item.id}
            title={item.is_active ? 'Klik untuk menonaktifkan' : 'Klik untuk mengaktifkan'}
            className="inline-flex items-center gap-2 text-xs font-medium disabled:cursor-wait disabled:opacity-60"
        >
            <span className={cx('relative inline-flex h-5 w-9 shrink-0 rounded-full transition', item.is_active ? 'bg-emerald-500' : 'bg-slate-300')}>
                <span className={cx('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', item.is_active ? 'left-[18px]' : 'left-0.5')} />
            </span>
            <span className={item.is_active ? 'text-emerald-700' : 'text-slate-500'}>{item.is_active ? 'Aktif' : 'Nonaktif'}</span>
        </button>
    );
}

export function UpdatedCell({ item }) {
    return (
        <span className="whitespace-nowrap text-xs text-slate-500" title={`${formatDateTime(item.updated_at)} (${timeAgo(item.updated_at)})`}>
            {formatDate(item.updated_at)}
        </span>
    );
}

/** Kolom "Diperbarui" yang sama untuk semua modul. */
export const updatedColumn = { key: 'updated_at', label: 'Diperbarui', sortable: true, hideOnMobile: true, render: (item) => <UpdatedCell item={item} /> };

export const statusFilter = {
    name: 'status',
    label: 'Status',
    options: [
        { value: 'active', label: 'Aktif' },
        { value: 'inactive', label: 'Nonaktif' },
    ],
};

/** Isian aktif/nonaktif di form modal. */
export function ActiveSwitch({ data, setData, errors, label = 'Aktif (tampil di POS)' }) {
    return (
        <div className="sm:col-span-2">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3 hover:bg-slate-50">
                <span>
                    <span className="block text-sm font-medium text-slate-900">{label}</span>
                    <span className="text-xs text-slate-500">{data.is_active ? 'Saat ini aktif.' : 'Saat ini nonaktif, disembunyikan dari POS.'}</span>
                </span>
                <span className={cx('relative inline-flex h-6 w-11 shrink-0 rounded-full transition', data.is_active ? 'bg-emerald-500' : 'bg-slate-300')}>
                    <input type="checkbox" className="sr-only" checked={data.is_active} onChange={(e) => setData('is_active', e.target.checked)} />
                    <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', data.is_active ? 'left-[22px]' : 'left-0.5')} />
                </span>
            </label>
            {errors.is_active && <p className="mt-1.5 text-sm text-red-600">{errors.is_active}</p>}
        </div>
    );
}
