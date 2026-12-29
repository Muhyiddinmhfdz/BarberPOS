import { router } from '@inertiajs/react';
import { useState } from 'react';
import BarChart, { RankBars } from '../../components/charts/BarChart';
import { DateRangePicker } from '../../components/DatePicker';
import Icon from '../../components/Icon';
import { Button, Card, cx } from '../../components/ui';
import { datePresets, fullDate, rangeLabel, shortDate } from '../../lib/date';
import { formatNumber, formatPercent, formatRupiah } from '../../lib/format';
import AppLayout from '../../layouts/AppLayout';

const TABS = [
    { key: 'summary', label: 'Penjualan', icon: 'chart' },
    { key: 'barbers', label: 'Kapster & Komisi', icon: 'scissors' },
    { key: 'items', label: 'Layanan & Produk', icon: 'tag' },
    { key: 'payments', label: 'Metode Bayar', icon: 'card' },
    { key: 'profit', label: 'Laba Rugi', icon: 'wallet', sensitive: true },
];

const qs = (params) => new URLSearchParams(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== '')).toString();

export default function Index({ filters, summary, data, canSensitive, ownedOutlets, outletName, today }) {
    const [loading, setLoading] = useState(false);
    const tabs = TABS.filter((t) => !t.sensitive || canSensitive);
    const presets = datePresets(today).filter((p) => p.from && p.to);
    const params = { tab: filters.tab, from: filters.from, to: filters.to, scope: filters.scope === 'all' ? 'all' : null };

    const visit = (changes) =>
        router.get(route('reports.index'), Object.fromEntries(Object.entries({ ...params, ...changes }).filter(([, v]) => v)), {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });

    const exportUrl = `${route('reports.export')}?${qs(params)}`;
    const t = summary.totals;

    return (
        <AppLayout
            title="Laporan"
            header={
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900">Laporan</h1>
                        <p className="mt-0.5 text-sm text-slate-500">
                            {outletName} · {rangeLabel(filters.from, filters.to)}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 print:hidden">
                        <a
                            href={exportUrl}
                            className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-300 hover:bg-slate-50"
                        >
                            <Icon name="download" className="h-4 w-4" /> Export Excel
                        </a>
                        <Button variant="secondary" onClick={() => window.print()}>
                            <Icon name="printer" className="h-4 w-4" /> Cetak / PDF
                        </Button>
                    </div>
                </div>
            }
        >
            <div className="mb-5 flex flex-wrap items-end gap-3 print:hidden">
                <div className="w-full sm:w-72">
                    <DateRangePicker
                        key={`${filters.from}-${filters.to}`}
                        label="Periode"
                        from={filters.from}
                        to={filters.to}
                        presets={presets}
                        max={today}
                        onChange={(r) => visit({ from: r.from ?? presets[4].from, to: r.to ?? r.from ?? today })}
                    />
                </div>
                {ownedOutlets.length > 1 && (
                    <div className="inline-flex rounded-lg bg-slate-100 p-1 text-sm">
                        {[
                            ['outlet', 'Outlet aktif'],
                            ['all', `Semua outlet saya (${ownedOutlets.length})`],
                        ].map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => visit({ scope: key === 'all' ? 'all' : null })}
                                className={cx(
                                    'rounded-md px-3 py-1.5 font-medium',
                                    filters.scope === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                )}
                {loading && <span className="pb-2 text-sm text-slate-500">Memuat…</span>}
            </div>

            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Kpi label="Omzet" value={formatRupiah(t.total)} hint={`${formatNumber(t.transactions)} transaksi`} tone="bg-slate-900" />
                <Kpi label="Rata-rata / transaksi" value={formatRupiah(t.average)} hint={`${formatNumber(t.customers)} pelanggan terdaftar`} tone="bg-sky-500" />
                <Kpi label="Layanan" value={formatRupiah(t.services)} hint={`Produk ${formatRupiah(t.products)}`} tone="bg-amber-400" />
                <Kpi label="Total diskon" value={formatRupiah(t.discount)} hint="Diskon item + transaksi" tone="bg-emerald-500" />
            </div>

            <div className="-mx-4 mb-5 overflow-x-auto px-4 print:hidden">
                <nav className="flex min-w-max gap-1 border-b border-slate-200">
                    {tabs.map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => visit({ tab: tab.key })}
                            className={cx(
                                '-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium',
                                filters.tab === tab.key ? 'border-amber-500 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800',
                            )}
                        >
                            <Icon name={tab.icon} className="h-4 w-4" /> {tab.label}
                        </button>
                    ))}
                </nav>
            </div>

            <div className={cx('transition-opacity', loading && 'opacity-60')}>
                {filters.tab === 'summary' && <SummaryTab summary={summary} perOutlet={data} />}
                {filters.tab === 'barbers' && <BarbersTab rows={data} />}
                {filters.tab === 'items' && <ItemsTab rows={data} />}
                {filters.tab === 'payments' && <PaymentsTab rows={data} />}
                {filters.tab === 'profit' && <ProfitTab p={data} />}
            </div>
        </AppLayout>
    );
}

function Kpi({ label, value, hint, tone }) {
    return (
        <div className="relative overflow-hidden rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <span className={cx('absolute inset-y-0 left-0 w-1', tone)} />
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900 sm:text-2xl">{value}</p>
            {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
        </div>
    );
}

function Table({ head, children, foot }) {
    return (
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                    <tr>
                        {head.map(([label, align], i) => (
                            <th
                                key={i}
                                className={cx(
                                    'whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500',
                                    align === 'right' ? 'text-right' : 'text-left',
                                )}
                            >
                                {label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">{children}</tbody>
                {foot && <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold">{foot}</tfoot>}
            </table>
        </div>
    );
}

const Td = ({ children, right, className }) => <td className={cx('whitespace-nowrap px-4 py-2.5', right && 'text-right tabular-nums', className)}>{children}</td>;
const Empty = ({ cols, text = 'Tidak ada data pada periode ini.' }) => (
    <tr>
        <td colSpan={cols} className="px-4 py-10 text-center text-slate-500">
            {text}
        </td>
    </tr>
);

function SummaryTab({ summary, perOutlet }) {
    const days = summary.days;
    const t = summary.totals;
    const active = days.filter((d) => d.transactions > 0);

    return (
        <div className="space-y-6">
            <Card>
                <h2 className="mb-3 text-sm font-semibold text-slate-900">Omzet per hari</h2>
                <BarChart data={days.map((d) => ({ key: d.date, label: shortDate(d.date), title: fullDate(d.date), value: d.total }))} format={formatRupiah} />
            </Card>

            {perOutlet && (
                <Table head={[['Outlet'], ['Transaksi', 'right'], ['Omzet', 'right']]}>
                    {perOutlet.length ? (
                        perOutlet.map((o) => (
                            <tr key={o.code}>
                                <Td>
                                    {o.name} <span className="font-mono text-xs text-slate-400">{o.code}</span>
                                </Td>
                                <Td right>{formatNumber(o.transactions)}</Td>
                                <Td right>{formatRupiah(o.total)}</Td>
                            </tr>
                        ))
                    ) : (
                        <Empty cols={3} />
                    )}
                </Table>
            )}

            <Table
                head={[['Tanggal'], ['Transaksi', 'right'], ['Layanan', 'right'], ['Produk', 'right'], ['Diskon', 'right'], ['Total', 'right']]}
                foot={
                    active.length > 0 && (
                        <tr>
                            <Td>Total</Td>
                            <Td right>{formatNumber(t.transactions)}</Td>
                            <Td right>{formatRupiah(t.services)}</Td>
                            <Td right>{formatRupiah(t.products)}</Td>
                            <Td right>{formatRupiah(t.discount)}</Td>
                            <Td right>{formatRupiah(t.total)}</Td>
                        </tr>
                    )
                }
            >
                {active.length ? (
                    [...active].reverse().map((d) => (
                        <tr key={d.date}>
                            <Td>{fullDate(d.date)}</Td>
                            <Td right>{formatNumber(d.transactions)}</Td>
                            <Td right>{formatRupiah(d.services)}</Td>
                            <Td right>{formatRupiah(d.products)}</Td>
                            <Td right className="text-slate-500">
                                {d.discount ? formatRupiah(d.discount) : '-'}
                            </Td>
                            <Td right className="font-semibold text-slate-900">
                                {formatRupiah(d.total)}
                            </Td>
                        </tr>
                    ))
                ) : (
                    <Empty cols={6} text="Belum ada transaksi pada periode ini." />
                )}
            </Table>
        </div>
    );
}

function BarbersTab({ rows }) {
    const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
    return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
                <h2 className="mb-4 text-sm font-semibold text-slate-900">Omzet layanan per kapster</h2>
                {rows.length ? (
                    <RankBars rows={rows} valueKey="revenue" format={formatRupiah} sub={(r) => `${formatNumber(r.services)} layanan · komisi ${formatRupiah(r.commission)}`} />
                ) : (
                    <p className="text-sm text-slate-500">Belum ada data.</p>
                )}
            </Card>
            <div className="lg:col-span-2">
                <Table
                    head={[['Kapster'], ['Layanan', 'right'], ['Transaksi', 'right'], ['Omzet', 'right'], ['Komisi', 'right']]}
                    foot={
                        rows.length > 0 && (
                            <tr>
                                <Td>Total</Td>
                                <Td right>{formatNumber(sum('services'))}</Td>
                                <Td right>{formatNumber(sum('transactions'))}</Td>
                                <Td right>{formatRupiah(sum('revenue'))}</Td>
                                <Td right>{formatRupiah(sum('commission'))}</Td>
                            </tr>
                        )
                    }
                >
                    {rows.length ? (
                        rows.map((r) => (
                            <tr key={r.barber_id ?? 'none'}>
                                <Td className={cx('font-medium', r.barber_id ? 'text-slate-900' : 'italic text-slate-500')}>{r.name}</Td>
                                <Td right>{formatNumber(r.services)}</Td>
                                <Td right>{formatNumber(r.transactions)}</Td>
                                <Td right>
                                    {formatRupiah(r.revenue)}
                                    {r.gross !== r.revenue && <span className="block text-xs text-slate-400">kotor {formatRupiah(r.gross)}</span>}
                                </Td>
                                <Td right className="font-semibold text-emerald-700">
                                    {formatRupiah(r.commission)}
                                </Td>
                            </tr>
                        ))
                    ) : (
                        <Empty cols={5} />
                    )}
                </Table>
                <p className="mt-2 text-xs text-slate-500">
                    Komisi dihitung saat transaksi dan tersimpan per item (perubahan persentase komisi tidak mengubah transaksi lama). Transaksi batal tidak dihitung.
                </p>
            </div>
        </div>
    );
}

function ItemsTab({ rows }) {
    const [type, setType] = useState('all');
    const list = rows.filter((r) => type === 'all' || r.type === type);
    const top = list.slice(0, 8);

    return (
        <div className="space-y-6">
            <div className="inline-flex rounded-lg bg-slate-100 p-1 text-sm print:hidden">
                {[
                    ['all', 'Semua'],
                    ['service', 'Layanan'],
                    ['product', 'Produk'],
                ].map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => setType(key)}
                        className={cx('rounded-md px-3 py-1.5 font-medium', type === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900')}
                    >
                        {label}
                    </button>
                ))}
            </div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card>
                    <h2 className="mb-4 text-sm font-semibold text-slate-900">Terlaris (omzet)</h2>
                    {top.length ? (
                        <RankBars
                            rows={top.map((r) => ({ ...r, key: `${r.type}-${r.name}` }))}
                            valueKey="revenue"
                            format={formatRupiah}
                            sub={(r) => `${formatNumber(r.quantity)}× terjual`}
                        />
                    ) : (
                        <p className="text-sm text-slate-500">Belum ada data.</p>
                    )}
                </Card>
                <div className="lg:col-span-2">
                    <Table head={[['Nama'], ['Jenis'], ['Terjual', 'right'], ['Omzet', 'right'], ['HPP', 'right'], ['Laba kotor', 'right']]}>
                        {list.length ? (
                            list.map((r) => (
                                <tr key={`${r.type}-${r.name}`}>
                                    <Td className="font-medium text-slate-900">{r.name}</Td>
                                    <Td>
                                        <span
                                            className={cx(
                                                'rounded-full px-2 py-0.5 text-xs font-medium',
                                                r.type === 'service' ? 'bg-amber-50 text-amber-700' : 'bg-sky-50 text-sky-700',
                                            )}
                                        >
                                            {r.type === 'service' ? 'Layanan' : 'Produk'}
                                        </span>
                                    </Td>
                                    <Td right>{formatNumber(r.quantity)}</Td>
                                    <Td right>{formatRupiah(r.revenue)}</Td>
                                    <Td right className="text-slate-500">
                                        {r.cost === null ? '-' : formatRupiah(r.cost)}
                                    </Td>
                                    <Td right className={cx(r.profit !== null && r.profit < 0 && 'text-red-600')}>
                                        {r.profit === null ? '-' : formatRupiah(r.profit)}
                                    </Td>
                                </tr>
                            ))
                        ) : (
                            <Empty cols={6} />
                        )}
                    </Table>
                    <p className="mt-2 text-xs text-slate-500">Omzet sudah dipotong diskon. HPP = harga modal produk saat terjual.</p>
                </div>
            </div>
        </div>
    );
}

function PaymentsTab({ rows }) {
    const total = rows.reduce((a, r) => a + r.amount, 0);
    return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card>
                <h2 className="mb-4 text-sm font-semibold text-slate-900">Komposisi pembayaran</h2>
                {rows.length ? (
                    <RankBars
                        rows={rows}
                        valueKey="amount"
                        format={formatRupiah}
                        sub={(r) => `${formatNumber(r.transactions)} transaksi · ${formatPercent(total ? (r.amount / total) * 100 : 0)}`}
                    />
                ) : (
                    <p className="text-sm text-slate-500">Belum ada data.</p>
                )}
            </Card>
            <div className="lg:col-span-2">
                <Table
                    head={[['Metode'], ['Jenis'], ['Transaksi', 'right'], ['Jumlah', 'right']]}
                    foot={
                        rows.length > 0 && (
                            <tr>
                                <Td>Total</Td>
                                <Td />
                                <Td />
                                <Td right>{formatRupiah(total)}</Td>
                            </tr>
                        )
                    }
                >
                    {rows.length ? (
                        rows.map((r) => (
                            <tr key={`${r.name}-${r.type}`}>
                                <Td className="font-medium text-slate-900">{r.name}</Td>
                                <Td className="text-slate-500">{r.type_label}</Td>
                                <Td right>{formatNumber(r.transactions)}</Td>
                                <Td right className="font-semibold">
                                    {formatRupiah(r.amount)}
                                </Td>
                            </tr>
                        ))
                    ) : (
                        <Empty cols={4} />
                    )}
                </Table>
                <p className="mt-2 text-xs text-slate-500">Tunai sudah dikurangi kembalian. Satu transaksi bisa dibayar dengan beberapa metode (split).</p>
            </div>
        </div>
    );
}

function ProfitTab({ p }) {
    const Line = ({ label, value, strong, minus, indent, tone }) => (
        <div className={cx('flex items-baseline justify-between gap-4 py-2', strong && 'border-t border-slate-200 font-semibold text-slate-900', indent && 'pl-4 text-slate-600')}>
            <span>{label}</span>
            <span className={cx('tabular-nums', tone)}>
                {minus && value > 0 ? '− ' : ''}
                {formatRupiah(Math.abs(value))}
            </span>
        </div>
    );

    return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
                <h2 className="mb-2 text-sm font-semibold text-slate-900">Laba rugi</h2>
                <div className="text-sm">
                    <Line label="Penjualan layanan" value={p.services} indent />
                    <Line label="Penjualan produk" value={p.products} indent />
                    <Line label="Total penjualan bersih" value={p.revenue} strong />
                    <Line label="HPP produk terjual" value={p.cogs} minus indent />
                    <Line label="Laba kotor" value={p.gross_profit} strong />
                    {p.other_income > 0 && <Line label="Pendapatan lain" value={p.other_income} indent tone="text-emerald-700" />}
                    <Line label="Komisi kapster" value={p.commission} minus indent />
                    {p.expenses.map((e) => (
                        <Line key={e.name} label={`Pengeluaran · ${e.name}`} value={e.amount} minus indent />
                    ))}
                    <div
                        className={cx(
                            'mt-2 flex items-baseline justify-between gap-4 rounded-lg px-3 py-3 text-base font-semibold',
                            p.net_profit >= 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700',
                        )}
                    >
                        <span>Laba bersih</span>
                        <span className="tabular-nums">
                            {p.net_profit < 0 ? '− ' : ''}
                            {formatRupiah(Math.abs(p.net_profit))}
                        </span>
                    </div>
                </div>
            </Card>
            <div className="space-y-4">
                <Kpi label="Margin bersih" value={formatPercent(p.margin)} hint="Laba bersih ÷ penjualan bersih" tone={p.net_profit >= 0 ? 'bg-emerald-500' : 'bg-red-500'} />
                <Kpi label="Total pengeluaran" value={formatRupiah(p.expense_total)} hint={`${p.expenses.length} kategori`} tone="bg-amber-400" />
                <Kpi label="Pembelian stok" value={formatRupiah(p.purchases)} hint="Bukan biaya: masuk ke HPP saat produk terjual" tone="bg-sky-500" />
                <Kpi label="Hutang supplier" value={formatRupiah(p.payables)} hint="Sisa pembelian yang belum dibayar (saat ini)" tone="bg-slate-900" />
                {p.capital > 0 && <Kpi label="Modal disetor" value={formatRupiah(p.capital)} hint="Setoran owner periode ini, bukan laba" tone="bg-violet-500" />}
            </div>
        </div>
    );
}
