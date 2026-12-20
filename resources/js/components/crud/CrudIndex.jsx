import { Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import Icon from '../Icon';
import Pagination from '../Pagination';
import { cx } from '../ui';

/**
 * Halaman daftar data master: pencarian, tab Aktif/Terhapus, edit, hapus (soft delete), pulihkan.
 *
 * columns: [{ label, render: (item) => node, className? }]
 */
export default function CrudIndex({
    title,
    description,
    resource,
    singular,
    items,
    filters,
    trashedCount,
    columns,
    canDelete = true,
    searchPlaceholder = 'Cari nama...',
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const firstRender = useRef(true);

    const visit = (params) =>
        router.get(route(`${resource}.index`), params, { preserveState: true, preserveScroll: true, replace: true });

    // Cari otomatis 300 ms setelah berhenti mengetik.
    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }
        const timer = setTimeout(() => visit({ search: search || undefined, trashed: filters.trashed ? 1 : undefined }), 300);
        return () => clearTimeout(timer);
    }, [search]);

    const switchTab = (trashed) => visit({ search: search || undefined, trashed: trashed ? 1 : undefined });

    const destroy = (item) => {
        if (confirm(`Hapus ${singular.toLowerCase()} "${item.name}"?\nData bisa dipulihkan dari tab Terhapus.`)) {
            router.delete(route(`${resource}.destroy`, item.id), { preserveScroll: true });
        }
    };

    const restore = (item) => router.patch(route(`${resource}.restore`, item.id), {}, { preserveScroll: true });

    const tabClass = (active) =>
        cx(
            'rounded-lg px-3 py-1.5 text-sm font-medium transition',
            active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
        );

    return (
        <AppLayout
            title={title}
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
                        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
                    </div>
                    <Link
                        href={route(`${resource}.create`)}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                    >
                        <Icon name="plus" className="h-4 w-4" /> Tambah {singular}
                    </Link>
                </div>
            }
        >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-1 rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
                    <button type="button" className={tabClass(!filters.trashed)} onClick={() => switchTab(false)}>
                        Data
                    </button>
                    <button type="button" className={tabClass(filters.trashed)} onClick={() => switchTab(true)}>
                        Terhapus
                        {trashedCount > 0 && (
                            <span className="ml-1.5 rounded-full bg-red-100 px-1.5 text-xs text-red-700">{trashedCount}</span>
                        )}
                    </button>
                </div>
                <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full rounded-lg border-slate-300 text-sm shadow-sm focus:border-amber-500 focus:ring-amber-500 sm:w-72"
                />
            </div>

            <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                            <tr>
                                {columns.map((c) => (
                                    <th key={c.label} className={cx('px-4 py-3', c.className)}>
                                        {c.label}
                                    </th>
                                ))}
                                {filters.trashed && <th className="px-4 py-3">Dihapus</th>}
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {items.data.map((item) => (
                                <tr key={item.id} className={filters.trashed ? 'bg-slate-50/60 text-slate-500' : ''}>
                                    {columns.map((c) => (
                                        <td key={c.label} className={cx('px-4 py-3', c.className)}>
                                            {c.render(item)}
                                        </td>
                                    ))}
                                    {filters.trashed && <td className="whitespace-nowrap px-4 py-3 text-xs">{item.deleted_at}</td>}
                                    <td className="whitespace-nowrap px-4 py-3 text-right">
                                        {filters.trashed ? (
                                            canDelete && (
                                                <button type="button" onClick={() => restore(item)} className="font-medium text-emerald-600 hover:text-emerald-800">
                                                    Pulihkan
                                                </button>
                                            )
                                        ) : (
                                            <>
                                                <Link href={route(`${resource}.edit`, item.id)} className="font-medium text-slate-700 hover:text-slate-900">
                                                    Edit
                                                </Link>
                                                {canDelete && (
                                                    <button type="button" onClick={() => destroy(item)} className="ml-3 font-medium text-red-600 hover:text-red-800">
                                                        Hapus
                                                    </button>
                                                )}
                                            </>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {items.data.length === 0 && (
                                <tr>
                                    <td colSpan={columns.length + 2} className="px-4 py-10 text-center text-slate-500">
                                        {filters.search
                                            ? `Tidak ada hasil untuk "${filters.search}".`
                                            : filters.trashed
                                              ? 'Tidak ada data terhapus.'
                                              : `Belum ada ${singular.toLowerCase()}.`}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>{items.total > 0 && `Menampilkan ${items.from}–${items.to} dari ${items.total}`}</span>
            </div>
            <Pagination links={items.links} />
        </AppLayout>
    );
}
