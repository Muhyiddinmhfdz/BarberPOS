import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { DatePicker, DateRangePicker } from '../DatePicker';
import Icon from '../Icon';
import Modal from '../Modal';
import { Button, cx } from '../ui';
import { formatDateTime } from '../../lib/format';
import { rangeLabel, shortDate } from '../../lib/date';
import { http } from '../../lib/http';
import { toast } from '../Toast';
import { TABLE_PROPS } from './FormModal';

/**
 * DataTable server-side untuk Inertia.
 *
 * Cari, filter, sort dan paging dikirim sebagai query string ke controller;
 * server yang memotong data (LIMIT/OFFSET), browser hanya menerima 1 halaman.
 *
 * columns: [{ key, label, sortable?, align?, className?, hideOnMobile?, render(item, ctx) }]
 *   - kolom pertama dipakai sebagai judul kartu di tampilan HP.
 * filterControls (semua filter tanggal memakai datepicker):
 *   - [{ name, label, options: [{ value, label }] }]                 dropdown
 *   - [{ name, label, type: 'date', min?, max?, today? }]               satu tanggal
 *   - [{ type: 'daterange', from, to, label, presets?, min?, max? }]  rentang; from/to = nama parameter
 * tabs: { name, options: [{ value, label, count?, icon? }] } (default: Semua data / Terhapus)
 * renderActions(item, ctx): ganti tombol edit/hapus bawaan; onRowClick(item): baris bisa diklik.
 * toolbar({ visit, filters }): elemen tambahan di bawah kolom cari (mis. tombol periode).
 * indexRoute: nama route daftar jika bukan "{resource}.index"; showActions=false: tanpa kolom Aksi.
 */
export default function DataTable({
    resource,
    singular,
    items,
    filters,
    perPageOptions = [10, 20, 50, 100],
    trashedCount = 0,
    columns,
    filterControls = [],
    canDelete = true,
    canToggle = false,
    onCreate,
    onEdit,
    searchPlaceholder = 'Cari...',
    defaultSort = 'name',
    defaultDirection = 'asc',
    tabs,
    renderActions,
    onRowClick,
    rowClassName,
    emptyText,
    toolbar,
    indexRoute,
    showActions = true,
}) {
    const tabConfig = tabs ?? {
        name: 'trashed',
        options: [
            { value: false, label: 'Semua data' },
            { value: true, label: 'Terhapus', count: trashedCount, icon: 'trash' },
        ],
    };
    /** Nama parameter URL yang dipakai tiap filter (rentang tanggal memakai dua). */
    const filterNames = filterControls.flatMap((f) => (f.type === 'daterange' ? [f.from, f.to] : [f.name]));
    const [search, setSearch] = useState(filters.search ?? '');
    const [loading, setLoading] = useState(false);
    const [confirm, setConfirm] = useState(null); // item yang akan dihapus
    const searchRef = useRef(null);
    const firstRender = useRef(true);

    /** Bangun query string dari filter saat ini + perubahan; nilai default tidak ditulis di URL. */
    const visit = (changes = {}, { resetPage = true } = {}) => {
        const next = { ...filters, search, ...changes };
        const params = {};
        if (next.search) params.search = next.search;
        if (tabs ? next[tabs.name] : next.trashed) params[tabConfig.name] = tabs ? next[tabs.name] : 1;
        filterNames.forEach((name) => next[name] && (params[name] = next[name]));
        const [baseSort, baseDirection] = next.trashed ? ['deleted_at', 'desc'] : [defaultSort, defaultDirection];
        if (next.sort && !(next.sort === baseSort && next.direction === baseDirection)) {
            params.sort = next.sort;
            params.direction = next.direction;
        }
        if (next.per_page && next.per_page !== 20) params.per_page = next.per_page;
        if (!resetPage && items.current_page > 1) params.page = items.current_page;

        router.get(route(indexRoute ?? `${resource}.index`), params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });
    };

    // Cari otomatis 350 ms setelah berhenti mengetik.
    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }
        const timer = setTimeout(() => visit({ search }), 350);
        return () => clearTimeout(timer);
    }, [search]);

    // Tekan "/" untuk langsung ke kolom cari.
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
                e.preventDefault();
                searchRef.current?.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    const sortBy = (key) => {
        const direction = filters.sort === key ? (filters.direction === 'asc' ? 'desc' : 'asc') : defaultDirection;
        visit({ sort: key, direction });
    };

    const goTo = (url) => url && router.get(url, {}, { preserveState: true, preserveScroll: false, onStart: () => setLoading(true), onFinish: () => setLoading(false) });

    const [busyId, setBusyId] = useState(null); // baris yang sedang diproses (cegah klik ganda)

    /** Hapus / pulihkan / aktif-nonaktif: kirim pakai JavaScript, lalu muat ulang tabel dari server. */
    const action = async (method, name, item) => {
        if (busyId !== null) return false;
        setBusyId(item.id);
        setLoading(true);

        try {
            const result = await http[method](route(`${resource}.${name}`, item.id));
            toast.success(result.message);
            router.reload({ only: TABLE_PROPS, onFinish: () => setLoading(false) });
            return true;
        } catch (error) {
            toast.error(error.message ?? 'Terjadi kesalahan. Silakan coba lagi.');
            setLoading(false);
            // Data sudah tidak ada (dihapus user lain dsb.) -> segarkan tabel.
            if (error.status === 404) router.reload({ only: TABLE_PROPS });
            return false;
        } finally {
            setBusyId(null);
        }
    };

    const ctx = {
        trashed: filters.trashed,
        search: filters.search,
        canToggle: canToggle && !filters.trashed,
        busyId,
        toggle: (item) => action('patch', 'toggle', item),
    };

    const activeFilters = [
        filters.search && { label: `Cari: "${filters.search}"`, clear: () => (setSearch(''), visit({ search: '' })) },
        ...filterControls.map((f) => {
            if (f.type === 'daterange') {
                const [from, to] = [filters[f.from] ?? null, filters[f.to] ?? null];
                if (!from && !to) return null;
                const preset = f.presets?.find((p) => p.from === from && p.to === to);
                return { label: `${f.label}: ${preset ? preset.label : rangeLabel(from, to)}`, clear: () => visit({ [f.from]: null, [f.to]: null }) };
            }
            const option = f.type === 'date' ? filters[f.name] && { label: shortDate(filters[f.name]) } : f.options.find((o) => o.value === filters[f.name]);
            return option && { label: `${f.label}: ${option.label}`, clear: () => visit({ [f.name]: null }) };
        }),
    ].filter(Boolean);

    const resetAll = () => {
        setSearch('');
        visit({ search: '', ...Object.fromEntries(filterNames.map((name) => [name, null])) });
    };

    const colSpan = columns.length + (filters.trashed ? 1 : 0) + (showActions ? 1 : 0);

    return (
        <>
            <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                {/* Tab + toolbar */}
                <div className="border-b border-slate-200 px-4 pt-3">
                    <div className="-mb-px flex gap-6 overflow-x-auto whitespace-nowrap text-sm font-medium">
                        {tabConfig.options.map(({ value, label, count, icon }) => (
                            <button
                                key={label}
                                type="button"
                                onClick={() =>
                                    value !== (filters[tabConfig.name] ?? (tabs ? null : false)) &&
                                    visit(tabs ? { [tabs.name]: value } : { trashed: value, sort: null, direction: null })
                                }
                                className={cx(
                                    'flex items-center gap-2 border-b-2 pb-3 transition',
                                    (filters[tabConfig.name] ?? (tabs ? null : false)) === value
                                        ? 'border-amber-500 text-slate-900'
                                        : 'border-transparent text-slate-500 hover:text-slate-800',
                                )}
                            >
                                {icon && <Icon name={icon} className="h-4 w-4" />}
                                {label}
                                {count > 0 && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{count}</span>}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="border-b border-slate-200 px-4 py-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                        <div className="relative flex-1">
                            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                ref={searchRef}
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={searchPlaceholder}
                                className="w-full rounded-lg border-slate-300 py-2 pl-9 pr-16 text-sm shadow-sm focus:border-amber-500 focus:ring-amber-500"
                            />
                            {search ? (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                                    aria-label="Hapus pencarian"
                                >
                                    <Icon name="x" className="h-4 w-4" />
                                </button>
                            ) : (
                                <kbd className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 px-1.5 text-xs text-slate-400 sm:block">/</kbd>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {filterControls.map((f) =>
                                f.type === 'daterange' ? (
                                    <DateRangePicker
                                        key={f.from}
                                        label={f.label}
                                        from={filters[f.from] ?? null}
                                        to={filters[f.to] ?? null}
                                        presets={f.presets}
                                        min={f.min}
                                        max={f.max}
                                        onChange={(r) => visit({ [f.from]: r.from, [f.to]: r.to })}
                                    />
                                ) : f.type === 'date' ? (
                                    <DatePicker
                                        key={f.name}
                                        label={f.label}
                                        value={filters[f.name] ?? null}
                                        min={f.min}
                                        max={f.max}
                                        today={f.today}
                                        onChange={(v) => visit({ [f.name]: v })}
                                    />
                                ) : (
                                    <select
                                        key={f.name}
                                        value={filters[f.name] ?? ''}
                                        onChange={(e) => visit({ [f.name]: e.target.value || null })}
                                        className={cx(
                                            'rounded-lg py-2 text-sm shadow-sm focus:border-amber-500 focus:ring-amber-500',
                                            filters[f.name] ? 'border-amber-400 bg-amber-50 text-amber-900' : 'border-slate-300',
                                        )}
                                        aria-label={f.label}
                                    >
                                        <option value="">{f.label}: Semua</option>
                                        {f.options.map((o) => (
                                            <option key={o.value} value={o.value}>
                                                {f.label}: {o.label}
                                            </option>
                                        ))}
                                    </select>
                                ),
                            )}
                            <select
                                value={filters.per_page}
                                onChange={(e) => visit({ per_page: Number(e.target.value) })}
                                className="rounded-lg border-slate-300 py-2 text-sm shadow-sm focus:border-amber-500 focus:ring-amber-500"
                                aria-label="Baris per halaman"
                            >
                                {perPageOptions.map((n) => (
                                    <option key={n} value={n}>
                                        {n} / halaman
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {toolbar && <div className="mt-3">{toolbar({ visit, filters })}</div>}

                    {activeFilters.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                            <Icon name="filter" className="h-3.5 w-3.5 text-slate-400" />
                            {activeFilters.map((f) => (
                                <span key={f.label} className="inline-flex items-center gap-1 rounded-full bg-amber-50 py-1 pl-2.5 pr-1 text-amber-900 ring-1 ring-amber-200">
                                    {f.label}
                                    <button type="button" onClick={f.clear} className="rounded-full p-0.5 hover:bg-amber-100" aria-label={`Hapus filter ${f.label}`}>
                                        <Icon name="x" className="h-3 w-3" />
                                    </button>
                                </span>
                            ))}
                            <button type="button" onClick={resetAll} className="font-medium text-slate-500 hover:text-slate-800">
                                Reset semua
                            </button>
                        </div>
                    )}
                </div>

                {/* Tabel (tablet & desktop) */}
                <div className="relative">
                    <LoadingBar show={loading} />
                    <div className={cx('hidden overflow-x-auto transition-opacity md:block', loading && 'opacity-60')}>
                        <table className="min-w-full text-sm">
                            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                                <tr>
                                    {columns.map((c) => (
                                        <th key={c.key} className={cx('whitespace-nowrap px-4 py-3', c.align === 'right' && 'text-right', c.headerClassName)}>
                                            {c.sortable ? (
                                                <SortButton active={filters.sort === c.key} direction={filters.direction} onClick={() => sortBy(c.key)} align={c.align}>
                                                    {c.label}
                                                </SortButton>
                                            ) : (
                                                c.label
                                            )}
                                        </th>
                                    ))}
                                    {filters.trashed && (
                                        <th className="whitespace-nowrap px-4 py-3">
                                            <SortButton active={filters.sort === 'deleted_at'} direction={filters.direction} onClick={() => sortBy('deleted_at')}>
                                                Dihapus
                                            </SortButton>
                                        </th>
                                    )}
                                    {showActions && <th className="px-4 py-3 text-right">Aksi</th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {items.data.map((item) => (
                                    <tr
                                        key={item.id}
                                        onClick={onRowClick ? () => onRowClick(item) : undefined}
                                        className={cx(
                                            'group transition hover:bg-amber-50/40',
                                            filters.trashed && 'text-slate-500',
                                            onRowClick && 'cursor-pointer',
                                            rowClassName?.(item),
                                        )}
                                    >
                                        {columns.map((c) => (
                                            <td key={c.key} className={cx('px-4 py-3 align-middle', c.align === 'right' && 'text-right', c.className)}>
                                                {c.render(item, ctx)}
                                            </td>
                                        ))}
                                        {filters.trashed && <td className="whitespace-nowrap px-4 py-3 text-xs">{formatDateTime(item.deleted_at)}</td>}
                                        {showActions && (
                                            <td className="whitespace-nowrap px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                                                {renderActions ? (
                                                    renderActions(item, ctx)
                                                ) : (
                                                    <RowActions
                                                        resource={resource}
                                                        item={item}
                                                        trashed={filters.trashed}
                                                        canDelete={canDelete}
                                                        onEdit={onEdit}
                                                        onDelete={setConfirm}
                                                        onRestore={(i) => action('patch', 'restore', i)}
                                                        busy={busyId === item.id}
                                                    />
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                ))}
                                {items.data.length === 0 && (
                                    <tr>
                                        <td colSpan={colSpan}>
                                            <EmptyState
                                                onCreate={onCreate}
                                                singular={singular}
                                                filters={filters}
                                                filtered={activeFilters.length > 0}
                                                onReset={resetAll}
                                                emptyText={emptyText}
                                            />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Kartu (HP) */}
                    <div className={cx('divide-y divide-slate-100 md:hidden', loading && 'opacity-60')}>
                        {items.data.map((item) => {
                            const [first, ...rest] = columns;
                            return (
                                <div
                                    key={item.id}
                                    className={cx('p-4', onRowClick && 'cursor-pointer active:bg-amber-50/60', rowClassName?.(item))}
                                    onClick={onRowClick ? () => onRowClick(item) : undefined}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0 flex-1">{first.render(item, ctx)}</div>
                                        {showActions && (
                                            <div onClick={(e) => e.stopPropagation()}>
                                                {renderActions ? (
                                                    renderActions(item, ctx)
                                                ) : (
                                                    <RowActions
                                                        resource={resource}
                                                        item={item}
                                                        trashed={filters.trashed}
                                                        canDelete={canDelete}
                                                        onEdit={onEdit}
                                                        onDelete={setConfirm}
                                                        onRestore={(i) => action('patch', 'restore', i)}
                                                        busy={busyId === item.id}
                                                    />
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                                        {rest
                                            .filter((c) => !c.hideOnMobile)
                                            .map((c) => (
                                                <div key={c.key}>
                                                    <dt className="text-xs text-slate-500">{c.label}</dt>
                                                    <dd className="mt-0.5">{c.render(item, ctx)}</dd>
                                                </div>
                                            ))}
                                        {filters.trashed && (
                                            <div>
                                                <dt className="text-xs text-slate-500">Dihapus</dt>
                                                <dd className="mt-0.5 text-xs">{formatDateTime(item.deleted_at)}</dd>
                                            </div>
                                        )}
                                    </dl>
                                </div>
                            );
                        })}
                        {items.data.length === 0 && (
                            <EmptyState onCreate={onCreate} singular={singular} filters={filters} filtered={activeFilters.length > 0} onReset={resetAll} emptyText={emptyText} />
                        )}
                    </div>
                </div>

                {/* Info + paging */}
                <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 text-sm sm:flex-row">
                    <p className="text-slate-600">
                        {items.total > 0 ? (
                            <>
                                Menampilkan <b className="text-slate-900">{items.from}</b>–<b className="text-slate-900">{items.to}</b> dari{' '}
                                <b className="text-slate-900">{items.total}</b> data
                            </>
                        ) : (
                            'Tidak ada data'
                        )}
                    </p>
                    <Paginator items={items} onGo={goTo} />
                </div>
            </div>

            <Modal show={confirm !== null} onClose={() => setConfirm(null)} maxWidth="max-w-md">
                {confirm && (
                    <div className="p-6">
                        <div className="flex gap-4">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                                <Icon name="trash" className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-semibold text-slate-900">
                                    Hapus {singular.toLowerCase()} “{confirm.name}”?
                                </h3>
                                <p className="mt-1 text-sm text-slate-600">
                                    Data dipindahkan ke tab <b>Terhapus</b> dan tidak muncul lagi di POS. Anda masih bisa memulihkannya kapan saja.
                                </p>
                            </div>
                        </div>
                        <div className="mt-6 flex justify-end gap-2">
                            <Button variant="secondary" onClick={() => setConfirm(null)}>
                                Batal
                            </Button>
                            <Button
                                variant="danger"
                                disabled={busyId !== null}
                                onClick={async () => {
                                    if (await action('delete', 'destroy', confirm)) setConfirm(null);
                                }}
                            >
                                {busyId !== null ? 'Menghapus…' : 'Ya, hapus'}
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>
        </>
    );
}

function SortButton({ active, direction, onClick, align, children }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cx('group/sort inline-flex items-center gap-1 uppercase hover:text-slate-900', active && 'text-slate-900', align === 'right' && 'flex-row-reverse')}
        >
            {children}
            <Icon
                name={active ? (direction === 'asc' ? 'chevron-up' : 'chevron-down') : 'sort'}
                className={cx('h-3.5 w-3.5', active ? 'text-amber-600' : 'text-slate-300 group-hover/sort:text-slate-500')}
            />
        </button>
    );
}

function RowActions({ item, trashed, canDelete, onEdit, onDelete, onRestore, busy }) {
    const btn = 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition';

    if (trashed) {
        return canDelete ? (
            <button
                type="button"
                onClick={() => onRestore(item)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 disabled:opacity-50 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
            >
                <Icon name="restore" className="h-3.5 w-3.5" /> {busy ? 'Memulihkan…' : 'Pulihkan'}
            </button>
        ) : (
            <span className="text-xs text-slate-400">—</span>
        );
    }

    return (
        <div className="inline-flex items-center gap-1">
            <button type="button" onClick={() => onEdit(item)} className={cx(btn, 'hover:bg-slate-100 hover:text-slate-900')} title="Edit" aria-label={`Edit ${item.name}`}>
                <Icon name="pencil" className="h-4 w-4" />
            </button>
            {canDelete && (
                <button type="button" onClick={() => onDelete(item)} className={cx(btn, 'hover:bg-red-50 hover:text-red-600')} title="Hapus" aria-label={`Hapus ${item.name}`}>
                    <Icon name="trash" className="h-4 w-4" />
                </button>
            )}
        </div>
    );
}

function Paginator({ items, onGo }) {
    if (items.last_page <= 1) return null;

    const links = items.links;
    const prev = links[0];
    const next = links[links.length - 1];
    const pages = links.slice(1, -1);
    const base = 'inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg px-2 text-sm';

    return (
        <nav className="flex items-center gap-1" aria-label="Halaman">
            <button
                type="button"
                disabled={!prev.url}
                onClick={() => onGo(prev.url)}
                className={cx(base, 'text-slate-600 hover:bg-slate-100 disabled:opacity-30')}
                aria-label="Sebelumnya"
            >
                <Icon name="chevron-left" className="h-4 w-4" />
            </button>
            {pages.map((link, i) =>
                link.url ? (
                    <button
                        key={i}
                        type="button"
                        onClick={() => onGo(link.url)}
                        className={cx(base, link.active ? 'bg-slate-900 font-semibold text-white' : 'text-slate-700 hover:bg-slate-100')}
                        aria-current={link.active ? 'page' : undefined}
                    >
                        {link.label}
                    </button>
                ) : (
                    <span key={i} className={cx(base, 'text-slate-400')}>
                        …
                    </span>
                ),
            )}
            <button
                type="button"
                disabled={!next.url}
                onClick={() => onGo(next.url)}
                className={cx(base, 'text-slate-600 hover:bg-slate-100 disabled:opacity-30')}
                aria-label="Berikutnya"
            >
                <Icon name="chevron-right" className="h-4 w-4" />
            </button>
        </nav>
    );
}

function EmptyState({ onCreate, singular, filters, filtered, onReset, emptyText }) {
    return (
        <div className="flex flex-col items-center px-4 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Icon name={filtered ? 'search' : filters.trashed ? 'trash' : 'inbox'} className="h-6 w-6" />
            </div>
            {filtered ? (
                <>
                    <p className="mt-3 font-medium text-slate-900">Tidak ada yang cocok</p>
                    <p className="mt-1 text-sm text-slate-500">Coba kata kunci lain atau hapus filter.</p>
                    <button type="button" onClick={onReset} className="mt-4 text-sm font-semibold text-amber-700 hover:text-amber-900">
                        Reset pencarian & filter
                    </button>
                </>
            ) : emptyText ? (
                <>
                    <p className="mt-3 font-medium text-slate-900">{emptyText.title}</p>
                    <p className="mt-1 text-sm text-slate-500">{emptyText.body}</p>
                </>
            ) : filters.trashed ? (
                <>
                    <p className="mt-3 font-medium text-slate-900">Tempat sampah kosong</p>
                    <p className="mt-1 text-sm text-slate-500">{singular} yang dihapus akan muncul di sini dan bisa dipulihkan.</p>
                </>
            ) : (
                <>
                    <p className="mt-3 font-medium text-slate-900">Belum ada {singular.toLowerCase()}</p>
                    <p className="mt-1 text-sm text-slate-500">Mulai dengan menambahkan {singular.toLowerCase()} pertama untuk outlet ini.</p>
                    <button
                        type="button"
                        onClick={onCreate}
                        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                    >
                        <Icon name="plus" className="h-4 w-4" /> Tambah {singular}
                    </button>
                </>
            )}
        </div>
    );
}

function LoadingBar({ show }) {
    return (
        <div className={cx('absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden transition-opacity', show ? 'opacity-100' : 'opacity-0')}>
            <div className="h-full w-1/3 animate-[datatable-loading_1s_ease-in-out_infinite] bg-amber-500" />
        </div>
    );
}
