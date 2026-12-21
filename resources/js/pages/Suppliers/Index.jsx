import { Link } from '@inertiajs/react';
import { StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import Icon from '../../components/Icon';
import { formatRupiah } from '../../lib/format';
import { supplierForm as form } from '../../features/purchases/supplierForm';

export default function Index(props) {
    return (
        <MasterIndex
            {...props}
            form={form}
            title="Supplier"
            description="Pemasok produk. Dipilih saat mencatat pembelian."
            icon="truck"
            resource="suppliers"
            singular="Supplier"
            canToggle
            headerActions={
                <Link
                    href={route('purchases.index', { new: 1 })}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                >
                    <Icon name="cart" className="h-4 w-4" /> Catat pembelian
                </Link>
            }
            searchPlaceholder="Cari nama, telepon atau alamat..."
            filterControls={[statusFilter]}
            columns={[
                { key: 'name', label: 'Supplier', sortable: true, render: (s, ctx) => <TitleCell item={s} ctx={ctx} subtitle={s.address} avatar /> },
                {
                    key: 'phone',
                    label: 'Telepon',
                    render: (s) =>
                        s.phone ? (
                            <a
                                href={`https://wa.me/62${s.phone.replace(/^0/, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="font-mono text-sm text-emerald-700 hover:underline"
                                onClick={(e) => e.stopPropagation()}
                            >
                                {s.phone}
                            </a>
                        ) : (
                            <span className="text-slate-400">-</span>
                        ),
                },
                {
                    key: 'payable',
                    label: 'Hutang',
                    align: 'right',
                    render: (s) =>
                        s.payable > 0 ? (
                            <span className="whitespace-nowrap font-semibold tabular-nums text-amber-700">{formatRupiah(s.payable)}</span>
                        ) : (
                            <span className="text-xs text-slate-400">Lunas</span>
                        ),
                },
                { key: 'notes', label: 'Catatan', hideOnMobile: true, render: (s) => <span className="line-clamp-2 text-sm text-slate-500">{s.notes || '-'}</span> },
                { key: 'is_active', label: 'Status', render: (s, ctx) => <StatusToggle item={s} ctx={ctx} /> },
                updatedColumn,
            ]}
        />
    );
}
