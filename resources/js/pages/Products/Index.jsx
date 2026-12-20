import { StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import { formatRupiah } from '../../lib/format';

export default function Index(props) {
    return (
        <MasterIndex
            {...props}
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
