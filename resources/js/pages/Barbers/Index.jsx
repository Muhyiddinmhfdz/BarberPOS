import { StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import { formatPercent } from '../../lib/format';

export default function Index(props) {
    return (
        <MasterIndex
            {...props}
            title="Barber"
            description="Kapster di outlet ini beserta persentase komisinya."
            icon="scissors"
            resource="barbers"
            singular="Barber"
            canToggle
            searchPlaceholder="Cari nama atau nomor telepon..."
            filterControls={[statusFilter]}
            columns={[
                { key: 'name', label: 'Barber', sortable: true, render: (b, ctx) => <TitleCell item={b} ctx={ctx} subtitle={b.phone} avatar /> },
                {
                    key: 'commission_percent',
                    label: 'Komisi',
                    sortable: true,
                    render: (b) => (
                        <div className="flex items-center gap-2">
                            <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 lg:block">
                                <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, b.commission_percent)}%` }} />
                            </div>
                            <span className="font-medium tabular-nums text-slate-900">{formatPercent(b.commission_percent)}</span>
                        </div>
                    ),
                },
                { key: 'is_active', label: 'Status', render: (b, ctx) => <StatusToggle item={b} ctx={ctx} /> },
                updatedColumn,
            ]}
        />
    );
}
