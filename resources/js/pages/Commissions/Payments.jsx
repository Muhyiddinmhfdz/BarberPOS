import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import DataTable from '../../components/datatable/DataTable';
import { Highlight } from '../../components/datatable/cells';
import Icon from '../../components/Icon';
import { cx } from '../../components/ui';
import PaymentDetailModal from '../../features/commissions/PaymentDetailModal';
import { datePresets, fullDate, rangeLabel } from '../../lib/date';
import { formatRupiah } from '../../lib/format';
import AppLayout from '../../layouts/AppLayout';

export default function Payments({ items, filters, perPageOptions, options, today }) {
    const [selected, setSelected] = useState(null);

    return (
        <AppLayout
            title="Riwayat Pembayaran Komisi"
            header={
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                            <Icon name="receipt" className="h-5 w-5" />
                        </span>
                        <div>
                            <h1 className="text-xl font-semibold text-slate-900">Riwayat Pembayaran Komisi</h1>
                            <p className="mt-0.5 text-sm text-slate-500">Klik pembayaran untuk melihat rincian atau membatalkannya.</p>
                        </div>
                    </div>
                    <Link
                        href={route('commissions.index')}
                        className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                    >
                        <Icon name="chevron-left" className="h-4 w-4" /> Belum dibayar
                    </Link>
                </div>
            }
        >
            <DataTable
                resource="commissions"
                indexRoute="commissions.payments.index"
                singular="Pembayaran komisi"
                items={items}
                filters={filters}
                perPageOptions={perPageOptions}
                defaultSort="paid_on"
                defaultDirection="desc"
                tabs={{
                    name: 'status',
                    options: [
                        { value: null, label: 'Semua' },
                        { value: 'active', label: 'Dibayar' },
                        { value: 'void', label: 'Batal' },
                    ],
                }}
                searchPlaceholder="Cari kapster, akun atau catatan..."
                filterControls={[
                    { type: 'daterange', from: 'from', to: 'to', label: 'Tanggal bayar', presets: datePresets(today), max: today },
                    { name: 'barber', label: 'Kapster', options: options.barbers },
                ]}
                emptyText={{ title: 'Belum ada pembayaran komisi', body: 'Pembayaran dari halaman Komisi akan muncul di sini.' }}
                showActions={false}
                onRowClick={setSelected}
                columns={[
                    {
                        key: 'barber_name',
                        label: 'Kapster',
                        sortable: true,
                        render: (p, { search }) => (
                            <div className="min-w-0">
                                <p className="font-medium text-slate-900">
                                    <Highlight text={p.barber} query={search} />
                                    {p.voided && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">Batal</span>}
                                </p>
                                {(p.void_reason || p.notes) && <p className="truncate text-xs text-slate-500">{p.void_reason || p.notes}</p>}
                            </div>
                        ),
                    },
                    { key: 'period', label: 'Periode', className: 'whitespace-nowrap text-slate-600', render: (p) => rangeLabel(p.period_from, p.period_to) },
                    { key: 'paid_on', label: 'Tanggal bayar', sortable: true, className: 'whitespace-nowrap text-slate-600', render: (p) => fullDate(p.paid_on) },
                    { key: 'source', label: 'Dibayar dari', className: 'text-slate-600', render: (p) => p.source },
                    {
                        key: 'amount',
                        label: 'Jumlah',
                        sortable: true,
                        align: 'right',
                        render: (p) => <span className={cx('whitespace-nowrap font-semibold tabular-nums', p.voided ? 'text-slate-400 line-through' : 'text-slate-900')}>{formatRupiah(p.amount)}</span>,
                    },
                    { key: 'user', label: 'Oleh', hideOnMobile: true, render: (p) => <span className="text-slate-500">{p.user ?? '-'}</span> },
                ]}
            />

            <PaymentDetailModal row={selected} onClose={() => setSelected(null)} onChanged={() => router.reload({ only: ['items'] })} />
        </AppLayout>
    );
}
