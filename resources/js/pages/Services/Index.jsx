import CrudIndex from '../../components/crud/CrudIndex';
import { StatusBadge } from '../../components/ui';
import { formatRupiah } from '../../lib/format';

export default function Index(props) {
    return (
        <CrudIndex
            {...props}
            title="Layanan"
            description="Jasa yang dijual di outlet ini (potong rambut, cukur, dll)."
            resource="services"
            singular="Layanan"
            searchPlaceholder="Cari layanan..."
            columns={[
                {
                    label: 'Layanan',
                    render: (s) => (
                        <>
                            <p className="font-medium text-slate-900">{s.name}</p>
                            {s.description && <p className="line-clamp-1 text-xs text-slate-500">{s.description}</p>}
                        </>
                    ),
                },
                { label: 'Harga', className: 'whitespace-nowrap tabular-nums', render: (s) => formatRupiah(s.price) },
                { label: 'Durasi', className: 'whitespace-nowrap', render: (s) => (s.duration_minutes ? `${s.duration_minutes} menit` : '-') },
                { label: 'Status', render: (s) => <StatusBadge active={s.is_active} /> },
            ]}
        />
    );
}
