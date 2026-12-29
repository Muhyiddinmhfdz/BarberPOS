import { Link } from '@inertiajs/react';
import DataTable from '../../components/datatable/DataTable';
import Icon from '../../components/Icon';
import { cx } from '../../components/ui';
import { datePresets } from '../../lib/date';
import { formatDateTime, formatNumber, formatRupiah } from '../../lib/format';
import AppLayout from '../../layouts/AppLayout';

const TONES = {
    sale: 'bg-sky-50 text-sky-700',
    sale_void: 'bg-slate-100 text-slate-600',
    purchase: 'bg-emerald-50 text-emerald-700',
    purchase_void: 'bg-red-50 text-red-700',
    adjust_in: 'bg-emerald-50 text-emerald-700',
    adjust_out: 'bg-amber-50 text-amber-800',
    opname: 'bg-violet-50 text-violet-700',
};

export default function Movements({ items, filters, perPageOptions, options, today }) {
    const product = options.products.find((p) => Number(p.value) === filters.product);

    return (
        <AppLayout
            title="Kartu Stok"
            header={
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                            <Icon name="receipt" className="h-5 w-5" />
                        </span>
                        <div>
                            <h1 className="text-xl font-semibold text-slate-900">Kartu Stok{product ? ` · ${product.label}` : ''}</h1>
                            <p className="mt-0.5 text-sm text-slate-500">Semua barang masuk & keluar, lengkap dengan stok akhir setelah setiap kejadian.</p>
                        </div>
                    </div>
                    <Link
                        href={route('stocks.index')}
                        className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                    >
                        <Icon name="chevron-left" className="h-4 w-4" /> Stok produk
                    </Link>
                </div>
            }
        >
            <DataTable
                resource="stocks"
                indexRoute="stocks.movements"
                singular="Pergerakan"
                items={items}
                filters={filters}
                perPageOptions={perPageOptions}
                defaultSort="created_at"
                defaultDirection="desc"
                tabs={{ name: 'type', options: [{ value: null, label: 'Semua' }, ...options.types.filter((t) => !t.value.endsWith('_void'))] }}
                searchPlaceholder="Cari produk, nomor struk/pembelian, atau keterangan..."
                filterControls={[
                    { type: 'daterange', from: 'from', to: 'to', label: 'Tanggal', presets: datePresets(today), max: today },
                    { name: 'product', label: 'Produk', options: options.products.map((p) => ({ ...p, value: Number(p.value) })) },
                ]}
                emptyText={{ title: 'Belum ada pergerakan stok', body: 'Pembelian, penjualan dan penyesuaian stok akan muncul di sini.' }}
                showActions={false}
                columns={[
                    { key: 'created_at', label: 'Waktu', sortable: true, className: 'whitespace-nowrap text-sm text-slate-600', render: (m) => formatDateTime(m.created_at) },
                    {
                        key: 'product',
                        label: 'Produk',
                        render: (m) => (
                            <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">{m.product}</p>
                                {(m.reference_number || m.notes) && <p className="truncate text-xs text-slate-500">{[m.reference_number, m.notes].filter(Boolean).join(' · ')}</p>}
                            </div>
                        ),
                    },
                    {
                        key: 'type',
                        label: 'Jenis',
                        render: (m) => <span className={cx('whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold', TONES[m.type])}>{m.type_label}</span>,
                    },
                    {
                        key: 'quantity',
                        label: 'Masuk / Keluar',
                        align: 'right',
                        render: (m) => (
                            <span className={cx('font-semibold tabular-nums', m.quantity > 0 ? 'text-emerald-700' : 'text-red-600')}>
                                {m.quantity > 0 ? '+' : ''}
                                {formatNumber(m.quantity)}
                            </span>
                        ),
                    },
                    { key: 'stock_after', label: 'Stok akhir', align: 'right', className: 'tabular-nums font-medium text-slate-900', render: (m) => formatNumber(m.stock_after) },
                    {
                        key: 'unit_cost',
                        label: 'Modal/unit',
                        align: 'right',
                        hideOnMobile: true,
                        className: 'whitespace-nowrap tabular-nums text-slate-500',
                        render: (m) => (m.unit_cost ? formatRupiah(m.unit_cost) : '-'),
                    },
                    { key: 'user', label: 'Oleh', hideOnMobile: true, render: (m) => <span className="text-sm text-slate-500">{m.user ?? 'Sistem'}</span> },
                ]}
            />
        </AppLayout>
    );
}
