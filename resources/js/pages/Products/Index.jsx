import { ActiveSwitch, StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import MoneyInput from '../../components/crud/MoneyInput';
import { Field, Input, Textarea } from '../../components/ui';
import { formatRupiah } from '../../lib/format';

const form = {
    defaults: (p) => ({
        name: p?.name ?? '',
        price: p?.price ?? '',
        description: p?.description ?? '',
        is_active: p?.is_active ?? true,
    }),
    fields: ({ data, setData, errors, firstInput }) => (
        <>
            <Field label="Nama Produk" error={errors.name}>
                <Input ref={firstInput} value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={100} placeholder="Mis. Pomade Waterbased" required />
            </Field>
            <Field label="Harga Jual" error={errors.price}>
                <MoneyInput value={data.price} onChange={(v) => setData('price', v)} placeholder="0" required />
            </Field>
            <Field label="Deskripsi" error={errors.description} className="sm:col-span-2">
                <Textarea rows={2} value={data.description} onChange={(e) => setData('description', e.target.value)} placeholder="Opsional" />
            </Field>
            <ActiveSwitch data={data} setData={setData} errors={errors} />
        </>
    ),
};

export default function Index(props) {
    return (
        <MasterIndex
            {...props}
            form={form}
            title="Produk"
            description="Barang yang dijual di outlet ini. Hanya produk aktif yang tampil di POS."
            icon="cube"
            resource="products"
            singular="Produk"
            canToggle
            searchPlaceholder="Cari nama atau deskripsi produk..."
            filterControls={[statusFilter]}
            columns={[
                { key: 'name', label: 'Produk', sortable: true, render: (p, ctx) => <TitleCell item={p} ctx={ctx} subtitle={p.description} /> },
                { key: 'price', label: 'Harga Jual', sortable: true, align: 'right', className: 'whitespace-nowrap font-medium tabular-nums text-slate-900', render: (p) => formatRupiah(p.price) },
                { key: 'is_active', label: 'Status', render: (p, ctx) => <StatusToggle item={p} ctx={ctx} /> },
                updatedColumn,
            ]}
        />
    );
}
