import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import DataTable from '../../components/datatable/DataTable';
import StatCards from '../../components/datatable/StatCards';
import { Highlight } from '../../components/datatable/cells';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { toast } from '../../components/Toast';
import { cx } from '../../components/ui';
import { datePresets, fullDate } from '../../lib/date';
import { http } from '../../lib/http';
import AppLayout from '../../layouts/AppLayout';

const duration = (m) => (m == null ? null : `${Math.floor(m / 60)} j ${String(m % 60).padStart(2, '0')} m`);

/** Jam masuk/pulang + jarak GPS + tombol lihat selfie bukti. */
function SideCell({ side, tone, onPhoto }) {
    if (!side) return <span className="text-sm text-slate-400">Belum</span>;
    return (
        <div className="flex items-center gap-2">
            {side.photo && (
                <button
                    type="button"
                    onClick={(e) => (e.stopPropagation(), onPhoto(side.photo))}
                    className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200 hover:ring-amber-400"
                    title="Lihat foto"
                >
                    <img src={side.photo} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
            )}
            <div>
                <p className={cx('font-semibold tabular-nums', tone)}>{side.time}</p>
                {side.distance != null && (
                    <p className="flex items-center gap-0.5 text-xs text-slate-500">
                        <Icon name="location" className="h-3 w-3" /> {side.distance} m
                    </p>
                )}
            </div>
        </div>
    );
}

export default function Index({ items, filters, perPageOptions, stats, openCount, options, today, locationSet }) {
    const { can } = usePage().props;
    const [photo, setPhoto] = useState(null);
    const [busy, setBusy] = useState(null);

    const remove = async (a) => {
        if (!window.confirm(`Hapus absensi ${a.barber} tanggal ${fullDate(a.work_date)}? Foto buktinya ikut terhapus.`)) return;
        setBusy(a.id);
        try {
            const res = await http.delete(route('attendances.destroy', a.id));
            toast.success(res.message);
            router.reload({ only: ['items', 'stats', 'openCount'] });
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusy(null);
        }
    };

    return (
        <AppLayout
            title="Absensi"
            header={
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                            <Icon name="clock" className="h-5 w-5" />
                        </span>
                        <div>
                            <h1 className="text-xl font-semibold text-slate-900">Absensi Kapster</h1>
                            <p className="mt-0.5 text-sm text-slate-500">Absen masuk & pulang lewat scan wajah di tablet outlet, dengan lokasi GPS & foto bukti.</p>
                        </div>
                    </div>
                    <Link
                        href={route('attendance.kiosk')}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
                    >
                        <Icon name="face" className="h-4 w-4" /> Buka mode tablet
                    </Link>
                </div>
            }
        >
            {!locationSet && (
                <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
                    <Icon name="location" className="h-5 w-5 shrink-0" />
                    <span className="flex-1">Lokasi outlet untuk absensi belum diatur, jadi kapster belum bisa absen.</span>
                    {can.settings ? (
                        <Link href={route('settings.edit')} className="font-semibold underline">
                            Atur di Setting
                        </Link>
                    ) : (
                        <span>Minta owner mengaturnya di Setting.</span>
                    )}
                </div>
            )}

            <StatCards stats={stats} />

            <DataTable
                resource="attendances"
                singular="Absensi"
                items={items}
                filters={filters}
                perPageOptions={perPageOptions}
                defaultSort="work_date"
                defaultDirection="desc"
                searchPlaceholder="Cari nama kapster..."
                tabs={{
                    name: 'status',
                    options: [
                        { value: null, label: 'Semua' },
                        { value: 'open', label: 'Belum pulang', count: openCount, icon: 'clock' },
                        { value: 'done', label: 'Lengkap' },
                    ],
                }}
                filterControls={[
                    { type: 'daterange', from: 'from', to: 'to', label: 'Tanggal', presets: datePresets(today), max: today },
                    { name: 'barber', label: 'Kapster', options: options.barbers },
                ]}
                emptyText={{ title: 'Belum ada absensi', body: 'Daftarkan wajah kapster di menu Kapster, lalu buka mode tablet di outlet.' }}
                renderActions={(a) => (
                    <button
                        type="button"
                        onClick={() => remove(a)}
                        disabled={busy === a.id}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 ring-1 ring-slate-200 hover:bg-red-50 disabled:opacity-50"
                    >
                        <Icon name="trash" className="h-3.5 w-3.5" /> Hapus
                    </button>
                )}
                columns={[
                    {
                        key: 'work_date',
                        label: 'Tanggal',
                        sortable: true,
                        className: 'whitespace-nowrap',
                        render: (a) => <span className="text-sm text-slate-700">{fullDate(a.work_date)}</span>,
                    },
                    {
                        key: 'barber_name',
                        label: 'Kapster',
                        sortable: true,
                        render: (a, ctx) => (
                            <span className="font-medium text-slate-900">
                                <Highlight text={a.barber} query={ctx.search} />
                            </span>
                        ),
                    },
                    { key: 'check_in_at', label: 'Masuk', sortable: true, render: (a) => <SideCell side={a.in} tone="text-emerald-700" onPhoto={setPhoto} /> },
                    { key: 'check_out_at', label: 'Pulang', sortable: true, render: (a) => <SideCell side={a.out} tone="text-amber-700" onPhoto={setPhoto} /> },
                    {
                        key: 'minutes',
                        label: 'Lama kerja',
                        align: 'right',
                        render: (a) =>
                            a.minutes == null ? (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">Belum pulang</span>
                            ) : (
                                <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-slate-900">{duration(a.minutes)}</span>
                            ),
                    },
                ]}
            />

            <Modal show={!!photo} onClose={() => setPhoto(null)} maxWidth="max-w-md">
                {photo && (
                    <div className="p-3">
                        <img src={photo} alt="Foto bukti absen" className="w-full rounded-lg" />
                        <p className="mt-2 text-center text-xs text-slate-500">Foto bukti saat scan wajah. Klik di luar untuk menutup.</p>
                    </div>
                )}
            </Modal>
        </AppLayout>
    );
}
