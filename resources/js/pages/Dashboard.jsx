import { Link, router, usePage } from '@inertiajs/react';
import BarChart, { RankBars } from '../components/charts/BarChart';
import Icon from '../components/Icon';
import { Card, RoleBadge, cx } from '../components/ui';
import { shortDate } from '../lib/date';
import { formatNumber, formatRupiah } from '../lib/format';
import AppLayout from '../layouts/AppLayout';

const time = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const isToday = (iso, today) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' }) === today;

/** Perbandingan dengan kemarin: "+12% vs kemarin". */
function Delta({ now, before }) {
    if (!before && !now) return <span className="text-slate-400">Sama dengan kemarin</span>;
    if (!before) return <span className="text-emerald-600">Kemarin belum ada</span>;
    const pct = Math.round(((now - before) / before) * 100);
    return (
        <span className={cx('font-medium', pct > 0 ? 'text-emerald-600' : pct < 0 ? 'text-red-600' : 'text-slate-500')}>
            {pct > 0 ? '▲' : pct < 0 ? '▼' : '='} {Math.abs(pct)}% <span className="font-normal text-slate-400">vs kemarin</span>
        </span>
    );
}

function Kpi({ label, value, icon, children }) {
    return (
        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm">{label}</span>
                <Icon name={icon} className="h-5 w-5 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">{value}</p>
            <p className="mt-1 text-xs">{children}</p>
        </div>
    );
}

export default function Dashboard({ account, outletDetail, today, range, kpi, chart, barbers, latest, lowStock, cash }) {
    const { role, can } = usePage().props;
    const t = kpi.today;
    const y = kpi.yesterday;

    return (
        <AppLayout
            title="Dashboard"
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900">Halo, {account.name}</h1>
                        <p className="mt-0.5 text-sm text-slate-500">
                            {outletDetail.name} · {shortDate(today)}
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <RoleBadge role={role} className="text-sm" />
                        {can.pos && (
                            <Link
                                href={route('modules.pos')}
                                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
                            >
                                <Icon name="pos" className="h-5 w-5 text-amber-400" /> Buka POS
                            </Link>
                        )}
                    </div>
                </div>
            }
        >
            <div className={cx('grid gap-4 sm:grid-cols-2', can.reports ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
                {can.reports && (
                    <Kpi label="Omzet hari ini" value={formatRupiah(t.total)} icon="wallet">
                        <Delta now={t.total} before={y.total} />
                    </Kpi>
                )}
                <Kpi label="Transaksi hari ini" value={formatNumber(t.transactions)} icon="receipt">
                    <Delta now={t.transactions} before={y.transactions} />
                </Kpi>
                <Kpi label="Pelanggan hari ini" value={formatNumber(t.customers)} icon="users">
                    <span className="text-slate-400">Kemarin {formatNumber(y.customers)}</span>
                </Kpi>
                <CashCard cash={cash} canCash={can.cash} />
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
                {chart ? (
                    <Card className="lg:col-span-2">
                        <div className="mb-3 flex items-center justify-between gap-3">
                            <h2 className="text-sm font-semibold text-slate-900">Omzet {range} hari terakhir</h2>
                            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
                                {[7, 30].map((d) => (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() =>
                                            router.get(route('dashboard'), d === 7 ? {} : { days: d }, { only: ['chart', 'range'], preserveScroll: true, preserveState: true })
                                        }
                                        className={cx('rounded-md px-2.5 py-1 font-medium', range === d ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')}
                                    >
                                        {d} hari
                                    </button>
                                ))}
                            </div>
                        </div>
                        <BarChart
                            data={chart.map((d) => ({ key: d.date, label: shortDate(d.date, false), title: `${shortDate(d.date)} · ${d.transactions} transaksi`, value: d.total }))}
                            format={formatRupiah}
                            highlightLast
                        />
                        {can.reports && (
                            <Link href={route('reports.index')} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-amber-700 hover:text-amber-600">
                                Lihat laporan lengkap →
                            </Link>
                        )}
                    </Card>
                ) : (
                    <LatestCard latest={latest} today={today} className="lg:col-span-2" />
                )}

                <Card>
                    <h2 className="mb-4 text-sm font-semibold text-slate-900">Kapster tersibuk hari ini</h2>
                    {barbers.length ? (
                        <RankBars
                            rows={barbers}
                            valueKey="services"
                            format={(v) => `${formatNumber(v)} layanan`}
                            sub={barbers[0].revenue !== null ? (b) => formatRupiah(b.revenue) : undefined}
                        />
                    ) : (
                        <p className="text-sm text-slate-500">Belum ada layanan hari ini.</p>
                    )}
                </Card>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
                {chart && <LatestCard latest={latest} today={today} className="lg:col-span-2" />}
                {lowStock && (
                    <Card>
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-slate-900">Stok menipis / habis</h2>
                            {lowStock.count > 0 && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">{lowStock.count}</span>}
                        </div>
                        {lowStock.items.length ? (
                            <ul className="divide-y divide-slate-100 text-sm">
                                {lowStock.items.map((p) => (
                                    <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                                        <span className="truncate text-slate-800">{p.name}</span>
                                        <span className={cx('whitespace-nowrap text-xs font-semibold', p.stock <= 0 ? 'text-red-600' : 'text-amber-700')}>
                                            {p.stock <= 0 ? 'Habis' : `Sisa ${p.stock}`} <span className="font-normal text-slate-400">/ min {p.min_stock}</span>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-slate-500">Semua stok aman.</p>
                        )}
                        {lowStock.count > 0 && (
                            <Link href={route('stocks.index', { status: 'low' })} className="mt-3 inline-flex text-sm font-medium text-amber-700 hover:text-amber-600">
                                Kelola stok →
                            </Link>
                        )}
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}

function CashCard({ cash, canCash }) {
    const body = cash.open ? (
        <>
            <p className="mt-2 text-2xl font-semibold text-emerald-700">Kas terbuka</p>
            <p className="mt-1 text-xs text-slate-500">
                Sejak {time(cash.opened_at)}
                {cash.expected !== null && cash.expected !== undefined && <> · seharusnya {formatRupiah(cash.expected)}</>}
            </p>
        </>
    ) : (
        <>
            <p className="mt-2 text-2xl font-semibold text-slate-400">Kas tutup</p>
            <p className="mt-1 text-xs text-slate-500">Buka kas sebelum menerima tunai</p>
        </>
    );

    const inner = (
        <>
            <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm">Kas laci</span>
                <Icon name="cash" className="h-5 w-5 text-slate-400" />
            </div>
            {body}
        </>
    );

    const cls = 'block rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200';
    return canCash ? (
        <Link href={route('cash.index')} className={cx(cls, 'hover:ring-amber-300')}>
            {inner}
        </Link>
    ) : (
        <div className={cls}>{inner}</div>
    );
}

function LatestCard({ latest, today, className }) {
    const { can } = usePage().props;
    return (
        <Card className={className}>
            <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Transaksi terakhir</h2>
                {can.transactions && (
                    <Link href={route('transactions.index')} className="text-sm font-medium text-amber-700 hover:text-amber-600">
                        Semua →
                    </Link>
                )}
            </div>
            {latest.length ? (
                <ul className="divide-y divide-slate-100 text-sm">
                    {latest.map((tx) => (
                        <li key={tx.id} className="flex items-center justify-between gap-3 py-2.5">
                            <span className="min-w-0">
                                <span className={cx('block truncate font-mono text-xs', tx.voided ? 'text-slate-400 line-through' : 'text-slate-700')}>{tx.number}</span>
                                <span className="text-xs text-slate-500">
                                    {isToday(tx.paid_at, today) ? time(tx.paid_at) : new Date(tx.paid_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} ·{' '}
                                    {tx.customer || 'Umum'}
                                </span>
                            </span>
                            <span className={cx('whitespace-nowrap font-semibold tabular-nums', tx.voided ? 'text-slate-400 line-through' : 'text-slate-900')}>
                                {formatRupiah(tx.total)}
                                {tx.voided && <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 no-underline">BATAL</span>}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="text-sm text-slate-500">Belum ada transaksi.</p>
            )}
        </Card>
    );
}
