import CrudIndex from '../../components/crud/CrudIndex';
import { StatusBadge } from '../../components/ui';
import { formatPercent } from '../../lib/format';

export default function Index(props) {
    return (
        <CrudIndex
            {...props}
            title="Barber"
            description="Kapster yang bekerja di outlet ini beserta persentase komisinya."
            resource="barbers"
            singular="Barber"
            searchPlaceholder="Cari nama / telepon..."
            columns={[
                { label: 'Nama', render: (b) => <span className="font-medium text-slate-900">{b.name}</span> },
                { label: 'Telepon', className: 'whitespace-nowrap', render: (b) => b.phone || '-' },
                { label: 'Komisi', className: 'tabular-nums', render: (b) => formatPercent(b.commission_percent) },
                { label: 'Status', render: (b) => <StatusBadge active={b.is_active} /> },
            ]}
        />
    );
}
