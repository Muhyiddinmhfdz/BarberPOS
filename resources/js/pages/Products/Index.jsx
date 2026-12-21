import { ActiveSwitch, StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import MoneyInput from '../../components/crud/MoneyInput';
import { Link } from '@inertiajs/react';
import Icon from '../../components/Icon';
import { Field, Input, Textarea } from '../../components/ui';
import StockBadge from '../../features/inventory/StockBadge';
import { formatRupiah } from '../../lib/format';

const form = {
    defaults: (p) => ({
        name: p?.name ?? '',
        price: p?.price ?? '',
        cost: p?.cost ?? '',
        min_stock: p?.min_stock ?? 0,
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
            <Field label="Harga Modal (HPP)" error={errors.cost} hint="Otomatis diperbarui (rata-rata) setiap ada pembelian.">
                <MoneyInput value={data.cost} onChange={(v) => setData('cost', v)} placeholder="0" />
            </Field>
            <Field label="Stok Minimum" error={errors.min_stock} hint="Diberi tanda Menipis jika stok sampai angka ini.">
                <Input type="number" min={0} value={data.min_stock} onChange={(e) => setData('min_stock', e.target.value)} />
            </Field>
            {data.price !== '' && data.cost !== '' && Number(data.cost) > 0 && (
                <p className="text-sm text-slate-500 sm:col-span-2">
                    Untung per unit:{' '}
                    <b className={Number(data.price) - Number(data.cost) >= 0 ? 'text-emerald-700' : 'text-red-600'}>{formatRupiah(Number(data.price) - Number(data.cost))}</b>
                    {Number(data.price) > 0 && ` (${Math.round(((Number(data.price) - Number(data.cost)) / Number(data.price)) * 100)}%)`}
                </p>
            )}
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
            description="Barang yang dijual di outlet ini. Stok diubah lewat Pembelian & menu Stok."
            headerActions={
                <Link
                    href={route('stocks.index')}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                >
                    <Icon name="layers" className="h-4 w-4" /> Kelola stok
                </Link>
            }
            icon="cube"
            resource="products"
            singular="Produk"
            canToggle
            searchPlaceholder="Cari nama atau deskripsi produk..."
            filterControls={[statusFilter]}
            columns={[
                { key: 'name', label: 'Produk', sortable: true, render: (p, ctx) => <TitleCell item={p} ctx={ctx} subtitle={p.description} /> },
                {
                    key: 'price',
                    label: 'Harga Jual',
                    sortable: true,
                    align: 'right',
                    className: 'whitespace-nowrap font-medium tabular-nums text-slate-900',
                    render: (p) => formatRupiah(p.price),
                },
                {
                    key: 'cost',
                    label: 'Modal',
                    align: 'right',
                    hideOnMobile: true,
                    className: 'whitespace-nowrap tabular-nums text-slate-500',
                    render: (p) => (p.cost ? formatRupiah(p.cost) : '-'),
                },
                { key: 'stock', label: 'Stok', sortable: true, render: (p) => <StockBadge stock={p.stock} status={p.stock_status} /> },
                { key: 'is_active', label: 'Status', render: (p, ctx) => <StatusToggle item={p} ctx={ctx} /> },
                updatedColumn,
            ]}
        />
    );
}
