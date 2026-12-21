import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import DataTable from '../../components/datatable/DataTable';
import StatCards from '../../components/datatable/StatCards';
import { Highlight } from '../../components/datatable/cells';
import Icon from '../../components/Icon';
import { cx } from '../../components/ui';
import TransactionDetailModal, { StatusBadge } from '../../features/transactions/TransactionDetailModal';
import { formatDateTime, formatRupiah } from '../../lib/format';
import AppLayout from '../../layouts/AppLayout';

/** "2026-12-21" ± n hari, tanpa geser zona waktu. */
const shift = (ymd, days) => {
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

function periods(today) {
    return [
        { label: 'Hari ini', from: today, to: today },
        { label: 'Kemarin', from: shift(today, -1), to: shift(today, -1) },
        { label: '7 hari', from: shift(today, -6), to: today },
        { label: 'Bulan ini', from: `${today.slice(0, 8)}01`, to: today },
        { label: 'Semua waktu', from: null, to: null },
    ];
}

export default function Index({ items, filters, perPageOptions, stats, voidedCount, options, today, canVoid, ownerVoidOnly }) {
    const [detail, setDetail] = useState(null);

    const filterControls = [
        { name: 'from', label: 'Dari', type: 'date', max: today },
        { name: 'to', label: 'Sampai', type: 'date', max: today },
        { name: 'barber', label: 'Kapster', options: options.barbers },
        { name: 'method', label: 'Metode', options: options.methods },
        ...(options.cashiers.length > 1 ? [{ name: 'cashier', label: 'Kasir', options: options.cashiers }] : []),
    ];

    return (
        <AppLayout
            title="Transaksi"
            header={
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                            <Icon name="receipt" className="h-5 w-5" />
                        </span>
                        <div>
                            <h1 className="text-xl font-semibold text-slate-900">Riwayat Transaksi</h1>
                            <p className="mt-0.5 text-sm text-slate-500">
                                Semua transaksi outlet ini. Klik baris untuk detail, cetak ulang{canVoid ? ', atau batalkan (void)' : ''}.
                                {canVoid && ownerVoidOnly && ' Admin hanya bisa membatalkan transaksi hari ini.'}
                            </p>
                        </div>
                    </div>
                    <Link
                        href={route('modules.pos')}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
                    >
                        <Icon name="pos" className="h-4 w-4" /> Buka POS
                    </Link>
                </div>
            }
        >
            <StatCards stats={stats} />

            <DataTable
                resource="transactions"
                singular="Transaksi"
                items={items}
                filters={filters}
                perPageOptions={perPageOptions}
                defaultSort="paid_at"
                defaultDirection="desc"
                searchPlaceholder="Cari nomor struk atau nama pelanggan..."
                tabs={{
                    name: 'status',
                    options: [
                        { value: null, label: 'Semua' },
                        { value: 'paid', label: 'Selesai' },
                        { value: 'void', label: 'Batal', count: voidedCount, icon: 'x' },
                    ],
                }}
                filterControls={filterControls}
                toolbar={({ visit, filters: f }) => (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-xs font-medium text-slate-500">Periode:</span>
                        {periods(today).map((p) => {
                            const active = (f.from ?? null) === p.from && (f.to ?? null) === p.to;
                            return (
                                <button
                                    key={p.label}
                                    type="button"
                                    onClick={() => visit({ from: p.from, to: p.to })}
                                    className={cx(
                                        'rounded-full px-3 py-1 text-xs font-semibold transition',
                                        active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                                    )}
                                >
                                    {p.label}
                                </button>
                            );
                        })}
                    </div>
                )}
                emptyText={{ title: 'Belum ada transaksi', body: 'Transaksi dari layar POS akan muncul di sini.' }}
                onRowClick={(t) => setDetail(t.id)}
                rowClassName={(t) => t.voided && 'bg-red-50/30 text-slate-500'}
                renderActions={(t) => (
                    <button
                        type="button"
                        onClick={() => setDetail(t.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900"
                    >
                        <Icon name="receipt" className="h-3.5 w-3.5" /> Detail
                    </button>
                )}
                columns={[
                    {
                        key: 'number',
                        label: 'Transaksi',
                        sortable: true,
                        render: (t, ctx) => (
                            <div className="min-w-0">
                                <p className={cx('font-mono text-sm font-semibold', t.voided ? 'text-slate-400 line-through' : 'text-slate-900')}>
                                    <Highlight text={t.number} query={ctx.search} />
                                </p>
                                <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                                    {formatDateTime(t.paid_at)} {t.voided && <StatusBadge voided />}
                                </p>
                            </div>
                        ),
                    },
                    {
                        key: 'customer',
                        label: 'Pelanggan · Kapster',
                        render: (t, ctx) => (
                            <div className="min-w-0 text-sm">
                                <p className={cx('truncate', t.customer ? 'font-medium text-slate-800' : 'text-slate-400')}>
                                    {t.customer ? <Highlight text={t.customer} query={ctx.search} /> : 'Umum'}
                                </p>
                                {t.barbers.length > 0 && (
                                    <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                                        <Icon name="scissors" className="h-3 w-3" /> {t.barbers.join(', ')}
                                    </p>
                                )}
                            </div>
                        ),
                    },
                    {
                        key: 'items',
                        label: 'Item',
                        hideOnMobile: true,
                        render: (t) => (
                            <p className="max-w-xs truncate text-sm text-slate-600" title={t.items.join(', ')}>
                                {t.items.slice(0, 2).join(', ')}
                                {t.items.length > 2 && <span className="text-slate-400"> +{t.items.length - 2} lagi</span>}
                            </p>
                        ),
                    },
                    {
                        key: 'methods',
                        label: 'Bayar',
                        render: (t) => (
                            <div className="flex flex-wrap gap-1">
                                {t.methods.map((m) => (
                                    <span key={m} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                                        {m}
                                    </span>
                                ))}
                            </div>
                        ),
                    },
                    {
                        key: 'total',
                        label: 'Total',
                        sortable: true,
                        align: 'right',
                        render: (t) => (
                            <span className={cx('whitespace-nowrap font-semibold tabular-nums', t.voided ? 'text-slate-400 line-through' : 'text-slate-900')}>
                                {formatRupiah(t.total)}
                            </span>
                        ),
                    },
                    { key: 'cashier', label: 'Kasir', hideOnMobile: true, render: (t) => <span className="text-sm text-slate-600">{t.cashier}</span> },
                ]}
            />

            <TransactionDetailModal id={detail} onClose={() => setDetail(null)} onVoided={() => router.reload({ only: ['items', 'stats', 'voidedCount'] })} />
        </AppLayout>
    );
}
