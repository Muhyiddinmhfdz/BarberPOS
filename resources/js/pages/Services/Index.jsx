import { ActiveSwitch, StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import MoneyInput from '../../components/crud/MoneyInput';
import { Field, Input, Textarea } from '../../components/ui';
import { formatRupiah } from '../../lib/format';

const form = {
    defaults: (s) => ({
        name: s?.name ?? '',
        price: s?.price ?? '',
        duration_minutes: s?.duration_minutes ?? '',
        description: s?.description ?? '',
        is_active: s?.is_active ?? true,
    }),
    fields: ({ data, setData, errors, firstInput }) => (
        <>
            <Field label="Nama Layanan" error={errors.name} className="sm:col-span-2">
                <Input ref={firstInput} value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={100} placeholder="Mis. Potong Rambut" required />
            </Field>
            <Field label="Harga" error={errors.price}>
                <MoneyInput value={data.price} onChange={(v) => setData('price', v)} placeholder="0" required />
            </Field>
            <Field label="Durasi (menit)" error={errors.duration_minutes} hint="Opsional, untuk estimasi antrian.">
                <Input type="number" min={1} max={600} value={data.duration_minutes} onChange={(e) => setData('duration_minutes', e.target.value)} placeholder="30" />
            </Field>
            <Field label="Deskripsi" error={errors.description} className="sm:col-span-2">
                <Textarea rows={2} value={data.description} onChange={(e) => setData('description', e.target.value)} placeholder="Opsional, mis. termasuk keramas & styling" />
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
