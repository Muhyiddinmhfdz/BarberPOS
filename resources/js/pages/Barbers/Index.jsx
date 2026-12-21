import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import Icon from '../../components/Icon';
import FaceEnrollModal from '../../features/attendance/FaceEnrollModal';
import { cx } from '../../components/ui';
import { ActiveSwitch, StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import { Field, Input } from '../../components/ui';
import { formatPercent } from '../../lib/format';

const form = {
    defaults: (b) => ({
        name: b?.name ?? '',
        phone: b?.phone ?? '',
        commission_percent: b?.commission_percent ?? 40,
        is_active: b?.is_active ?? true,
    }),
    fields: ({ data, setData, errors, firstInput }) => (
        <>
            <Field label="Nama Kapster" error={errors.name}>
                <Input ref={firstInput} value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={100} required />
            </Field>
            <Field label="Nomor Telepon" error={errors.phone}>
                <Input type="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} placeholder="08xxxxxxxxxx" />
            </Field>
            <Field label="Komisi (%)" error={errors.commission_percent} hint="Persentase dari harga layanan yang dikerjakan." className="sm:col-span-2">
                <div className="mt-1 flex items-center gap-3">
                    <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={data.commission_percent || 0}
                        onChange={(e) => setData('commission_percent', e.target.value)}
                        className="flex-1 accent-amber-500"
                        aria-label="Geser komisi"
                    />
                    <div className="relative w-28">
                        <Input
                            type="number"
                            min={0}
                            max={100}
                            step="0.01"
                            value={data.commission_percent}
                            onChange={(e) => setData('commission_percent', e.target.value)}
                            className="!mt-0 pr-8 text-right tabular-nums"
                            required
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-sm text-slate-500">%</span>
                    </div>
                </div>
            </Field>
            <ActiveSwitch data={data} setData={setData} errors={errors} label="Aktif (bisa dipilih di POS)" />
        </>
    ),
};

/** Status wajah absensi; klik untuk daftar / daftar ulang. */
function FaceCell({ barber, onOpen }) {
    const done = barber.face_samples > 0;
    return (
        <button
            type="button"
            onClick={(e) => (e.stopPropagation(), onOpen(barber))}
            className={cx(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 transition',
                done ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100' : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50',
            )}
        >
            <Icon name="face" className="h-3.5 w-3.5" /> {done ? 'Terdaftar' : 'Daftarkan'}
        </button>
    );
}

export default function Index(props) {
    const { can } = usePage().props;
    const [faceFor, setFaceFor] = useState(null);
    const canFace = !!can['attendance.manage'];

    return (
        <MasterIndex
            {...props}
            form={form}
            title="Kapster"
            description="Kapster di outlet ini beserta persentase komisinya."
            icon="scissors"
            resource="barbers"
            singular="Kapster"
            canToggle
            searchPlaceholder="Cari nama atau nomor telepon..."
            filterControls={[statusFilter]}
            columns={[
                { key: 'name', label: 'Kapster', sortable: true, render: (b, ctx) => <TitleCell item={b} ctx={ctx} subtitle={b.phone} avatar /> },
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
                ...(canFace
                    ? [
                          {
                              key: 'face',
                              label: 'Wajah absen',
                              render: (b, ctx) => (ctx.trashed ? <span className="text-xs text-slate-400">-</span> : <FaceCell barber={b} onOpen={setFaceFor} />),
                          },
                      ]
                    : []),
                { key: 'is_active', label: 'Status', render: (b, ctx) => <StatusToggle item={b} ctx={ctx} /> },
                updatedColumn,
            ]}
        >
            {canFace && <FaceEnrollModal barber={faceFor} onClose={() => setFaceFor(null)} />}
        </MasterIndex>
    );
}
