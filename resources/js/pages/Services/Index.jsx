import { StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import { formatRupiah } from '../../lib/format';

export default function Index(props) {
    return (
        <MasterIndex
            {...props}
            title="Layanan"
            description="Jasa yang dijual di outlet ini. Hanya layanan aktif yang tampil di POS."
            icon="tag"
            resource="services"
            singular="Layanan"
            canToggle
            searchPlaceholder="Cari nama atau deskripsi layanan..."
            filterControls={[statusFilter]}
            columns={[
                { key: 'name', label: 'Layanan', sortable: true, render: (s, ctx) => <TitleCell item={s} ctx={ctx} subtitle={s.description} /> },
                { key: 'price', label: 'Harga', sortable: true, align: 'right', className: 'whitespace-nowrap font-medium tabular-nums text-slate-900', render: (s) => formatRupiah(s.price) },
                {
                    key: 'duration_minutes',
                    label: 'Durasi',
                    sortable: true,
                    className: 'whitespace-nowrap',
                    render: (s) => (s.duration_minutes ? <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{s.duration_minutes} menit</span> : <span className="text-slate-400">-</span>),
                },
                { key: 'is_active', label: 'Status', render: (s, ctx) => <StatusToggle item={s} ctx={ctx} /> },
                updatedColumn,
            ]}
        />
    );
}
