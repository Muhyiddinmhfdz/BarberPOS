import CrudIndex from '../../components/crud/CrudIndex';
import { StatusBadge } from '../../components/ui';
import { formatRupiah } from '../../lib/format';

export default function Index(props) {
    return (
        <CrudIndex
            {...props}
            title="Produk"
            description="Barang yang dijual di outlet ini (pomade, shampoo, dll)."
            resource="products"
            singular="Produk"
            searchPlaceholder="Cari produk..."
            columns={[
                {
                    label: 'Produk',
                    render: (p) => (
                        <>
                            <p className="font-medium text-slate-900">{p.name}</p>
                            {p.description && <p className="line-clamp-1 text-xs text-slate-500">{p.description}</p>}
                        </>
                    ),
                },
                { label: 'Harga', className: 'whitespace-nowrap tabular-nums', render: (p) => formatRupiah(p.price) },
                { label: 'Status', render: (p) => <StatusBadge active={p.is_active} /> },
            ]}
        />
    );
}
