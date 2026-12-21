import { Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import DataTable from '../../components/datatable/DataTable';
import { Highlight } from '../../components/datatable/cells';
import StatCards from '../../components/datatable/StatCards';
import Icon from '../../components/Icon';
import { cx } from '../../components/ui';
import PurchaseDetailModal, { PAYMENT_BADGE } from '../../features/purchases/PurchaseDetailModal';
import PurchaseFormModal from '../../features/purchases/PurchaseFormModal';
import { datePresets, shortDate } from '../../lib/date';
import { formatRupiah } from '../../lib/format';
import AppLayout from '../../layouts/AppLayout';

const RELOAD = ['items', 'stats', 'voidedCount', 'openCount', 'options'];

export default function Index({ items, filters, perPageOptions, stats, voidedCount, openCount, options, today }) {
    const [creating, setCreating] = useState(false);
    const [detail, setDetail] = useState(null); // { id, row, pay }
    const open = (row, pay = false) => setDetail({ id: row.id, row, pay });

    // Dibuka dari tombol "Catat pembelian" di halaman Stok (?new=1).
    useEffect(() => {
        const url = new URL(window.location.href);
        if (url.searchParams.get('new')) {
            setCreating(true);
            url.searchParams.delete('new');
            window.history.replaceState(window.history.state, '', url);
        }
    }, []);

    return (
        <AppLayout
            title="Pembelian"
            header={
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                            <Icon name="cart" className="h-5 w-5" />
                        </span>
                        <div>
                            <h1 className="text-xl font-semibold text-slate-900">Pembelian</h1>
                            <p className="mt-0.5 text-sm text-slate-500">
                                Belanja produk dari supplier menambah stok & harga modal. Pembayaran ke supplier dicatat terpisah (bisa dicicil).
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link
                            href={route('suppliers.index')}
                            className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                        >
                            <Icon name="truck" className="h-4 w-4" /> Supplier
                        </Link>
                        <button
                            type="button"
                            onClick={() => setCreating(true)}
                            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
                        >
                            <Icon name="plus" className="h-4 w-4" /> Catat pembelian
                        </button>
                    </div>
                </div>
            }
        >
            <StatCards stats={stats} />

            <DataTable
                resource="purchases"
                singular="Pembelian"
                items={items}
                filters={filters}
                perPageOptions={perPageOptions}
                defaultSort="purchased_on"
                defaultDirection="desc"
                searchPlaceholder="Cari nomor, supplier atau produk..."
                tabs={{
                    name: 'status',
                    options: [
                        { value: null, label: 'Semua' },
                        { value: 'open', label: 'Belum lunas', count: openCount, icon: 'wallet' },
                        { value: 'paid', label: 'Lunas', icon: 'check' },
                        { value: 'void', label: 'Batal', count: voidedCount, icon: 'x' },
                    ],
                }}
                filterControls={[
                    { type: 'daterange', from: 'from', to: 'to', label: 'Tanggal', presets: datePresets(today), max: today },
                    { name: 'supplier', label: 'Supplier', options: options.suppliers.map((s) => ({ value: Number(s.value), label: s.label })) },
                ]}
                emptyText={{ title: 'Belum ada pembelian', body: 'Catat belanja produk dari supplier agar stok & harga modal selalu akurat.' }}
                onCreate={() => setCreating(true)}
                onRowClick={(p) => open(p)}
                rowClassName={(p) => p.voided && 'bg-red-50/30 text-slate-500'}
                renderActions={(p) => (
                    <div className="flex justify-end gap-1.5">
                        {!p.voided && p.remaining > 0 && (
                            <button
                                type="button"
                                onClick={() => open(p, true)}
                                className="rounded-lg bg-amber-400 px-2.5 py-1.5 text-xs font-semibold text-slate-900 hover:bg-amber-300"
                            >
                                Bayar
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => open(p)}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900"
                        >
                            Detail
                        </button>
                    </div>
                )}
                columns={[
                    {
                        key: 'number',
                        label: 'Pembelian',
                        sortable: true,
                        render: (p, ctx) => (
                            <div>
                                <p className={cx('font-mono text-sm font-semibold', p.voided ? 'text-slate-400 line-through' : 'text-slate-900')}>
                                    <Highlight text={p.number} query={ctx.search} />
                                </p>
                                <p className="flex items-center gap-2 text-xs text-slate-500">
                                    {shortDate(p.purchased_on)}
                                    {p.voided && <span className="rounded-full bg-red-100 px-1.5 text-[10px] font-semibold text-red-700">Batal</span>}
                                </p>
                            </div>
                        ),
                    },
                    { key: 'supplier', label: 'Supplier', render: (p, ctx) => <Highlight text={p.supplier ?? '—'} query={ctx.search} /> },
                    { key: 'items', label: 'Produk', hideOnMobile: true, render: (p) => <span className="line-clamp-2 text-sm text-slate-600">{p.items}</span> },
                    {
                        key: 'payment',
                        label: 'Pembayaran',
                        render: (p) =>
                            p.voided ? (
                                <span className="text-xs text-slate-400">-</span>
                            ) : (
                                <div>
                                    <span className={cx('rounded-full px-2 py-0.5 text-xs font-semibold', PAYMENT_BADGE[p.payment_status])}>{p.payment_label}</span>
                                    {p.remaining > 0 && (
                                        <p className={cx('mt-1 whitespace-nowrap text-xs', p.overdue ? 'font-medium text-red-600' : 'text-slate-500')}>
                                            Sisa {formatRupiah(p.remaining)}
                                            {p.due_on && ` · tempo ${shortDate(p.due_on, false)}`}
                                        </p>
                                    )}
                                </div>
                            ),
                    },
                    {
                        key: 'total',
                        label: 'Total',
                        sortable: true,
                        align: 'right',
                        render: (p) => (
                            <span className={cx('whitespace-nowrap font-semibold tabular-nums', p.voided ? 'text-slate-400 line-through' : 'text-slate-900')}>
                                {formatRupiah(p.total)}
                            </span>
                        ),
                    },
                ]}
            />

            <PurchaseFormModal
                show={creating}
                onClose={() => setCreating(false)}
                onSaved={(p) => {
                    router.reload({ only: RELOAD });
                    open(p, true); // langsung tawarkan pembayaran (bisa ditutup bila tempo)
                }}
                options={options}
                today={today}
            />
            <PurchaseDetailModal
                id={detail?.id}
                summary={detail?.row}
                startPaying={detail?.pay}
                onClose={() => setDetail(null)}
                onChanged={() => router.reload({ only: RELOAD })}
                sources={options.sources}
                today={today}
            />
        </AppLayout>
    );
}
