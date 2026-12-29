import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import DataTable from '../../components/datatable/DataTable';
import { Highlight } from '../../components/datatable/cells';
import StatCards from '../../components/datatable/StatCards';
import Icon from '../../components/Icon';
import AdjustStockModal from '../../features/inventory/AdjustStockModal';
import StockBadge from '../../features/inventory/StockBadge';
import { formatNumber, formatRupiah } from '../../lib/format';
import AppLayout from '../../layouts/AppLayout';

export default function Index({ items, filters, perPageOptions, stats, counts }) {
    const [adjusting, setAdjusting] = useState(null);

    return (
        <AppLayout
            title="Stok"
            header={
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                            <Icon name="layers" className="h-5 w-5" />
                        </span>
                        <div>
                            <h1 className="text-xl font-semibold text-slate-900">Stok Produk</h1>
                            <p className="mt-0.5 text-sm text-slate-500">Stok berkurang otomatis saat terjual dan bertambah saat pembelian.</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link
                            href={route('stocks.movements')}
                            className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                        >
                            <Icon name="receipt" className="h-4 w-4" /> Kartu stok
                        </Link>
                        <Link
                            href={route('purchases.index', { new: 1 })}
                            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
                        >
                            <Icon name="cart" className="h-4 w-4" /> Catat pembelian
                        </Link>
                    </div>
                </div>
            }
        >
            <StatCards stats={stats} />

            <DataTable
                resource="stocks"
                singular="Produk"
                items={items}
                filters={filters}
                perPageOptions={perPageOptions}
                defaultSort="name"
                defaultDirection="asc"
                searchPlaceholder="Cari nama produk..."
                tabs={{
                    name: 'status',
                    options: [
                        { value: null, label: 'Semua' },
                        { value: 'low', label: 'Menipis', count: counts.low, icon: 'alert' },
                        { value: 'out', label: 'Habis', count: counts.out, icon: 'x' },
                    ],
                }}
                emptyText={{ title: 'Tidak ada produk', body: 'Tambah produk di menu Produk terlebih dahulu.' }}
                rowClassName={(p) => !p.is_active && 'opacity-60'}
                renderActions={(p) => (
                    <div className="flex justify-end gap-1.5">
                        <Link
                            href={route('stocks.movements', { product: p.id })}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                            title="Kartu stok"
                        >
                            Riwayat
                        </Link>
                        <button type="button" onClick={() => setAdjusting(p)} className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                            Sesuaikan
                        </button>
                    </div>
                )}
                columns={[
                    {
                        key: 'name',
                        label: 'Produk',
                        sortable: true,
                        render: (p, ctx) => (
                            <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">
                                    <Highlight text={p.name} query={ctx.search} />
                                    {!p.is_active && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">Nonaktif</span>}
                                </p>
                                <p className="text-xs text-slate-500">Jual {formatRupiah(p.price)}</p>
                            </div>
                        ),
                    },
                    { key: 'stock', label: 'Stok', sortable: true, render: (p) => <StockBadge stock={p.stock} status={p.status} /> },
                    { key: 'min_stock', label: 'Minimum', hideOnMobile: true, className: 'tabular-nums text-slate-500', render: (p) => formatNumber(p.min_stock) },
                    {
                        key: 'cost',
                        label: 'Modal',
                        sortable: true,
                        align: 'right',
                        className: 'whitespace-nowrap tabular-nums text-slate-600',
                        render: (p) => (p.cost ? formatRupiah(p.cost) : '-'),
                    },
                    {
                        key: 'value',
                        label: 'Nilai stok',
                        align: 'right',
                        hideOnMobile: true,
                        className: 'whitespace-nowrap font-medium tabular-nums text-slate-900',
                        render: (p) => formatRupiah(p.value),
                    },
                ]}
            />

            <AdjustStockModal product={adjusting} onClose={() => setAdjusting(null)} onSaved={() => router.reload({ only: ['items', 'stats', 'counts'] })} />
        </AppLayout>
    );
}
