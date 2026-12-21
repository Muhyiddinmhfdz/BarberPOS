import { Link } from '@inertiajs/react';
import { ActiveSwitch, StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import Icon from '../../components/Icon';
import { Field, Input } from '../../components/ui';

const form = {
    defaults: (c) => ({ name: c?.name ?? '', description: c?.description ?? '', is_active: c?.is_active ?? true }),
    fields: ({ data, setData, errors, firstInput }) => (
        <>
            <Field label="Nama Kategori" error={errors.name}>
                <Input ref={firstInput} value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={100} placeholder="Mis. Listrik & Air" required />
            </Field>
            <Field label="Keterangan" error={errors.description}>
                <Input value={data.description} onChange={(e) => setData('description', e.target.value)} maxLength={255} placeholder="Opsional" />
            </Field>
            <ActiveSwitch data={data} setData={setData} errors={errors} label="Aktif (bisa dipilih saat mencatat pengeluaran)" />
        </>
    ),
};

export default function Index(props) {
    return (
        <MasterIndex
            {...props}
            form={form}
            title="Kategori Pengeluaran"
            description="Pengelompokan biaya untuk laporan laba rugi."
            icon="tag"
            resource="expense-categories"
            singular="Kategori"
            canToggle
            headerActions={
                <Link
                    href={route('expenses.index')}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                >
                    <Icon name="chevron-left" className="h-4 w-4" /> Pengeluaran
                </Link>
            }
            searchPlaceholder="Cari kategori..."
            filterControls={[statusFilter]}
            columns={[
                { key: 'name', label: 'Kategori', sortable: true, render: (c, ctx) => <TitleCell item={c} ctx={ctx} subtitle={c.description} /> },
                { key: 'is_active', label: 'Status', render: (c, ctx) => <StatusToggle item={c} ctx={ctx} /> },
                updatedColumn,
            ]}
        />
    );
}
