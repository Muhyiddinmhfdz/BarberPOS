import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import StatCards from '../../components/datatable/StatCards';
import { DateRangePicker } from '../../components/DatePicker';
import Icon from '../../components/Icon';
import { Button, cx } from '../../components/ui';
import { signedRupiah } from '../../features/commissions/CommissionLines';
import PayCommissionModal from '../../features/commissions/PayCommissionModal';
import { datePresets, fullDate, startOfMonth } from '../../lib/date';
import { formatNumber, formatRupiah } from '../../lib/format';
import AppLayout from '../../layouts/AppLayout';

export default function Index({ rows, filters, stats, banks, today }) {
    const [loading, setLoading] = useState(false);
    const [selected, setSelected] = useState(null); // { row, detail }
    const presets = datePresets(today).filter((p) => p.from && p.to);

    const visit = (range) =>
        router.get(route('commissions.index'), range, {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });

    return (
        <AppLayout
            title="Komisi"
            header={
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                            <Icon name="scissors" className="h-5 w-5" />
                        </span>
                        <div>
                            <h1 className="text-xl font-semibold text-slate-900">Komisi Kapster</h1>
                            <p className="mt-0.5 text-sm text-slate-500">Komisi yang belum dibayar. Laba rugi sudah memotong komisi, jadi jangan dicatat lagi di Pengeluaran.</p>
                        </div>
                    </div>
                    <Link
                        href={route('commissions.payments.index')}
                        className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                    >
                        <Icon name="receipt" className="h-4 w-4" /> Riwayat pembayaran
                    </Link>
                </div>
            }
        >
            <div className="mb-5 flex flex-wrap items-end gap-3">
                <div className="w-full sm:w-72">
                    <DateRangePicker
                        key={`${filters.from}-${filters.to}`}
                        label="Periode"
                        from={filters.from}
                        to={filters.to}
                        presets={presets}
                        max={today}
                        onChange={(r) => visit({ from: r.from ?? startOfMonth(today), to: r.to ?? r.from ?? today })}
                    />
                </div>
                {loading && <span className="pb-2 text-sm text-slate-500">Memuat…</span>}
            </div>

            <StatCards stats={stats} />

            <div className={cx('overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 transition-opacity', loading && 'opacity-60')}>
                {rows.length ? (
                    <ul className="divide-y divide-slate-100">
                        {rows.map((r) => (
                            <li key={r.barber_id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
                                <div className="min-w-0 flex-1 basis-56">
                                    <p className="font-medium text-slate-900">{r.barber}</p>
                                    <p className="text-sm text-slate-500">
                                        {formatNumber(r.services)} layanan · {formatRupiah(r.period)}
                                    </p>
                                    {r.correction !== 0 && (
                                        <p className={cx('text-xs font-medium', r.correction < 0 ? 'text-red-600' : 'text-sky-700')}>Koreksi {signedRupiah(r.correction)}</p>
                                    )}
                                    {r.older > 0 && (
                                        <p className="mt-1 text-xs text-amber-800">
                                            Masih ada {formatRupiah(r.older)} sebelum periode ini.{' '}
                                            <button type="button" onClick={() => visit({ from: r.older_from, to: filters.to })} className="text-left font-semibold underline">
                                                Tampilkan sejak {fullDate(r.older_from)}
                                            </button>
                                        </p>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={cx('mr-2 text-lg font-semibold tabular-nums', r.total < 0 ? 'text-red-600' : 'text-slate-900')}>{signedRupiah(r.total)}</span>
                                    {r.total !== 0 || r.correction !== 0 ? (
                                        <Button variant="secondary" onClick={() => setSelected({ row: r, detail: true })}>
                                            Rincian
                                        </Button>
                                    ) : null}
                                    {r.total > 0 && (
                                        <Button variant="accent" onClick={() => setSelected({ row: r, detail: false })}>
                                            Bayar
                                        </Button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="px-6 py-14 text-center">
                        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                            <Icon name="check" className="h-6 w-6" />
                        </span>
                        <p className="mt-3 font-medium text-slate-900">Tidak ada komisi yang belum dibayar</p>
                        <p className="mt-1 text-sm text-slate-500">Komisi muncul di sini setelah kapster mengerjakan layanan.</p>
                    </div>
                )}
            </div>

            <PayCommissionModal
                row={selected?.row ?? null}
                startDetail={selected?.detail}
                onChanged={() => router.reload({ only: ['rows', 'stats'] })}
                filters={filters}
                banks={banks}
                today={today}
                onClose={() => setSelected(null)}
                onPaid={() => {
                    setSelected(null);
                    router.reload({ only: ['rows', 'stats', 'banks'] });
                }}
            />
        </AppLayout>
    );
}
