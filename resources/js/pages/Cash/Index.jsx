import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import DataTable from '../../components/datatable/DataTable';
import StatCards from '../../components/datatable/StatCards';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { Button, cx } from '../../components/ui';
import { CloseCashModal, MovementModal, OpenCashCard } from '../../features/cash/CashForms';
import CashSummary from '../../features/cash/CashSummary';
import { useCloseCashGuard } from '../../features/cash/useCloseCashGuard';
import { fetchBootstrap } from '../../features/offline/session';
import { datePresets } from '../../lib/date';
import { formatDateTime, formatRupiah, formatTime } from '../../lib/format';
import { http } from '../../lib/http';
import AppLayout from '../../layouts/AppLayout';

const RELOAD = ['current', 'items', 'stats', 'counts'];
const reload = () => {
    router.reload({ only: RELOAD });
    // Status kas yang tersimpan untuk POS offline ikut diperbarui.
    fetchBootstrap(route('pos.api.bootstrap')).catch((e) => console.warn('Data POS offline belum diperbarui.', e));
};

function Difference({ value }) {
    if (value === null || value === undefined) return <span className="text-slate-400">-</span>;
    return (
        <span className={cx('whitespace-nowrap font-semibold tabular-nums', value === 0 ? 'text-emerald-700' : value < 0 ? 'text-red-600' : 'text-sky-700')}>
            {value === 0 ? 'Pas' : `${value < 0 ? '−' : '+'} ${formatRupiah(Math.abs(value))}`}
        </span>
    );
}

function Movements({ list }) {
    if (!list.length) return <p className="py-3 text-sm text-slate-500">Belum ada kas masuk/keluar manual.</p>;
    return (
        <ul className="divide-y divide-slate-100">
            {list.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0">
                        <span className="block truncate text-slate-800">{m.description}</span>
                        <span className="text-xs text-slate-500">
                            {formatTime(m.created_at)} · {m.user}
                        </span>
                    </span>
                    <span className={cx('whitespace-nowrap font-semibold tabular-nums', m.type === 'in' ? 'text-emerald-700' : 'text-red-600')}>
                        {m.type === 'in' ? '+' : '−'} {formatRupiah(m.amount)}
                    </span>
                </li>
            ))}
        </ul>
    );
}

function OpenSession({ session }) {
    const [movement, setMovement] = useState(null);
    const [closing, setClosing] = useState(false);
    const { block } = useCloseCashGuard();
    const startClosing = () => {
        reload(); // transaksi dari perangkat lain ikut terhitung sebelum uang dicocokkan
        setClosing(true);
    };

    return (
        <div className="grid gap-6 lg:grid-cols-5">
            <section className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200 lg:col-span-3">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
                    <div className="flex items-center gap-3">
                        <span className="relative flex h-3 w-3">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                            <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                        </span>
                        <div>
                            <h2 className="font-semibold text-slate-900">Kas sedang dibuka</h2>
                            <p className="text-xs text-slate-500">
                                Sejak {formatDateTime(session.opened_at)} oleh {session.opened_by}
                                {session.opening_notes && ` · ${session.opening_notes}`}
                            </p>
                        </div>
                    </div>
                    <button type="button" onClick={reload} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800">
                        <Icon name="sync" className="h-3.5 w-3.5" /> Perbarui
                    </button>
                </div>
                <div className="px-6 py-3">
                    <CashSummary summary={session.summary} />
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-4 sm:grid-cols-3">
                    <Button variant="secondary" onClick={() => setMovement('in')}>
                        <Icon name="arrow-down" className="h-4 w-4 text-emerald-600" /> Kas masuk
                    </Button>
                    <Button variant="secondary" onClick={() => setMovement('out')}>
                        <Icon name="arrow-up" className="h-4 w-4 text-red-600" /> Kas keluar
                    </Button>
                    <Button className="col-span-2 sm:col-span-1" onClick={startClosing} disabled={Boolean(block)}>
                        <Icon name="lock" className="h-4 w-4" /> Tutup kas
                    </Button>
                    {block && <p className="col-span-full text-sm text-amber-800">{block}</p>}
                </div>
            </section>

            <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200 lg:col-span-2">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Kas masuk / keluar</h3>
                <Movements list={session.movements} />
            </section>

            <MovementModal type={movement} onClose={() => setMovement(null)} onDone={reload} />
            <CloseCashModal session={session} show={closing} onClose={() => setClosing(false)} onDone={reload} />
        </div>
    );
}

function SessionDetail({ id, onClose }) {
    const [state, setState] = useState({ data: null, error: null });
    useEffect(() => {
        if (!id) return;
        setState({ data: null, error: null });
        http.get(route('cash.show', id))
            .then((res) => setState({ data: res.data, error: null }))
            .catch((err) => setState({ data: null, error: err.message }));
    }, [id]);
    const s = state.data;

    return (
        <Modal show={!!id} onClose={onClose} maxWidth="max-w-lg">
            <div className="flex max-h-[90dvh] flex-col">
                <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">Sesi kas</h2>
                        {s && (
                            <p className="text-sm text-slate-500">
                                {formatDateTime(s.opened_at)} – {s.closed_at ? formatDateTime(s.closed_at) : 'sekarang'}
                            </p>
                        )}
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                        <Icon name="x" className="h-5 w-5" />
                    </button>
                </div>
                <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
                    {!s && !state.error && <p className="py-8 text-center text-sm text-slate-500">Memuat…</p>}
                    {state.error && <p className="py-8 text-center text-sm text-red-600">{state.error}</p>}
                    {s && (
                        <>
                            <p className="text-xs text-slate-500">
                                Dibuka oleh {s.opened_by}
                                {s.closed_by && ` · ditutup oleh ${s.closed_by}`}
                            </p>
                            <CashSummary summary={s.summary} counted={s.counted_cash} />
                            <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                                <span className="text-slate-500">Uang dihitung</span>
                                <span className="font-semibold tabular-nums">{formatRupiah(s.counted_cash ?? 0)}</span>
                            </div>
                            {s.closing_notes && <p className="text-sm text-slate-600">Catatan: {s.closing_notes}</p>}
                            <div>
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Kas masuk / keluar</h3>
                                <Movements list={s.movements} />
                            </div>
                        </>
                    )}
                </div>
            </div>
        </Modal>
    );
}

export default function Index({ current, items, filters, perPageOptions, counts, stats, today, requireCash }) {
    const [detail, setDetail] = useState(null);

    return (
        <AppLayout
            title="Kas"
            header={
                <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <Icon name="cash" className="h-5 w-5" />
                    </span>
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900">Kas Laci</h1>
                        <p className="mt-0.5 text-sm text-slate-500">Buka kas dengan modal awal, catat kas masuk/keluar, lalu tutup dengan menghitung uang fisik.</p>
                    </div>
                </div>
            }
        >
            <div className="mb-8">{current ? <OpenSession session={current} /> : <OpenCashCard requireCash={requireCash} onDone={reload} />}</div>

            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">Riwayat tutup kas</h2>
            <StatCards stats={stats} />
            <DataTable
                resource="cash"
                singular="Sesi kas"
                items={items}
                filters={filters}
                perPageOptions={perPageOptions}
                defaultSort="opened_at"
                defaultDirection="desc"
                tabs={{
                    name: 'status',
                    options: [
                        { value: null, label: 'Semua' },
                        { value: 'short', label: 'Kurang', count: counts.short, icon: 'arrow-down' },
                        { value: 'over', label: 'Lebih', count: counts.over, icon: 'arrow-up' },
                    ],
                }}
                filterControls={[{ type: 'daterange', from: 'from', to: 'to', label: 'Tanggal', presets: datePresets(today), max: today }]}
                emptyText={{ title: 'Belum ada kas yang ditutup', body: 'Riwayat tutup kas beserta selisihnya akan muncul di sini.' }}
                onRowClick={(s) => setDetail(s.id)}
                showActions={false}
                columns={[
                    {
                        key: 'opened_at',
                        label: 'Sesi',
                        sortable: true,
                        render: (s) => (
                            <div>
                                <p className="font-medium text-slate-900">{formatDateTime(s.opened_at)}</p>
                                <p className="text-xs text-slate-500">s/d {formatDateTime(s.closed_at)}</p>
                            </div>
                        ),
                    },
                    {
                        key: 'opened_by',
                        label: 'Kasir',
                        hideOnMobile: true,
                        render: (s) => (
                            <span className="text-sm text-slate-600">
                                {s.opened_by}
                                {s.closed_by && s.closed_by !== s.opened_by && ` → ${s.closed_by}`}
                            </span>
                        ),
                    },
                    {
                        key: 'expected_cash',
                        label: 'Seharusnya',
                        align: 'right',
                        className: 'whitespace-nowrap tabular-nums text-slate-600',
                        render: (s) => formatRupiah(s.expected_cash),
                    },
                    {
                        key: 'counted_cash',
                        label: 'Dihitung',
                        align: 'right',
                        className: 'whitespace-nowrap tabular-nums font-medium text-slate-900',
                        render: (s) => formatRupiah(s.counted_cash),
                    },
                    { key: 'difference', label: 'Selisih', sortable: true, align: 'right', render: (s) => <Difference value={s.difference} /> },
                ]}
            />
            <SessionDetail id={detail} onClose={() => setDetail(null)} />
        </AppLayout>
    );
}
