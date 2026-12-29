import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Highlight, TitleCell, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import Icon from '../../components/Icon';
import CustomerHistoryModal from '../../features/customers/CustomerHistoryModal';
import customerForm from '../../features/customers/customerForm';

export default function Index(props) {
    const { can } = usePage().props;
    const [selected, setSelected] = useState(null);

    return (
        <MasterIndex
            {...props}
            form={customerForm}
            title="Pelanggan"
            description="Data pelanggan & member outlet ini. Klik pelanggan untuk melihat riwayat kunjungannya."
            icon="users"
            resource="customers"
            singular="Pelanggan"
            onRowClick={setSelected}
            canDelete={can['customers.delete']}
            searchPlaceholder="Cari nama, telepon, atau email..."
            filterControls={[
                {
                    name: 'member',
                    label: 'Tipe',
                    options: [
                        { value: 'member', label: 'Member' },
                        { value: 'regular', label: 'Umum' },
                    ],
                },
            ]}
            columns={[
                { key: 'name', label: 'Pelanggan', sortable: true, render: (c, ctx) => <TitleCell item={c} ctx={ctx} subtitle={c.notes} avatar /> },
                {
                    key: 'phone',
                    label: 'Kontak',
                    sortable: true,
                    render: (c, ctx) => (
                        <div className="text-sm">
                            {c.phone ? (
                                <p className="whitespace-nowrap tabular-nums text-slate-700">
                                    <Highlight text={c.phone} query={ctx.search} />
                                </p>
                            ) : (
                                <p className="text-slate-400">-</p>
                            )}
                            {c.email && (
                                <p className="truncate text-xs text-slate-500">
                                    <Highlight text={c.email} query={ctx.search} />
                                </p>
                            )}
                        </div>
                    ),
                },
                {
                    key: 'is_member',
                    label: 'Tipe',
                    sortable: true,
                    render: (c) =>
                        c.is_member ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                <Icon name="star" className="h-3 w-3" /> Member
                            </span>
                        ) : (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Umum</span>
                        ),
                },
                updatedColumn,
            ]}
        >
            <CustomerHistoryModal customer={selected} onClose={() => setSelected(null)} />
        </MasterIndex>
    );
}
