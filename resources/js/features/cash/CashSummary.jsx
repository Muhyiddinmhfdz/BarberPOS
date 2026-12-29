import { cx } from '../../components/ui';
import { formatRupiah } from '../../lib/format';

/** Rincian hitungan uang laci: modal + tunai masuk - keluar = seharusnya. */
export default function CashSummary({ summary, counted = null }) {
    const rows = [
        { label: 'Modal awal', value: summary.opening, sign: '' },
        { label: `Penjualan tunai (${summary.transactions} transaksi)`, value: summary.cash_sales, sign: '+' },
        summary.refunds > 0 && { label: 'Refund transaksi lama yang di-void', value: summary.refunds, sign: '−' },
        { label: 'Kas masuk manual', value: summary.cash_in, sign: '+' },
        summary.incomes > 0 && { label: 'Pemasukan ke kas (modal / lain-lain)', value: summary.incomes, sign: '+' },
        summary.expense_refunds > 0 && { label: 'Pengeluaran lama yang dihapus', value: summary.expense_refunds, sign: '+' },
        summary.purchase_refunds > 0 && { label: 'Bayar supplier lama yang dibatalkan', value: summary.purchase_refunds, sign: '+' },
        summary.commission_refunds > 0 && { label: 'Bayar komisi lama yang dibatalkan', value: summary.commission_refunds, sign: '+' },
        { label: 'Kas keluar manual', value: summary.cash_out, sign: '−' },
        summary.income_refunds > 0 && { label: 'Pemasukan lama yang dihapus', value: summary.income_refunds, sign: '−' },
        // Data lama (sebelum sumber dana = rekening bank): tampil hanya bila ada.
        summary.expenses > 0 && { label: 'Pengeluaran dari kas laci', value: summary.expenses, sign: '−' },
        summary.purchases > 0 && { label: 'Bayar supplier dari kas laci', value: summary.purchases, sign: '−' },
        summary.commissions > 0 && { label: 'Bayar komisi kapster dari kas laci', value: summary.commissions, sign: '−' },
    ].filter(Boolean);
    const diff = counted === null || counted === '' ? null : Number(counted) - summary.expected;

    return (
        <dl className="divide-y divide-slate-100 text-sm">
            {rows.map((r) => (
                <div key={r.label} className="flex items-center justify-between gap-3 py-2">
                    <dt className="text-slate-600">{r.label}</dt>
                    <dd className={cx('tabular-nums', r.sign === '−' && r.value ? 'text-red-600' : r.sign === '+' && r.value ? 'text-emerald-700' : 'text-slate-800')}>
                        {r.sign && r.value ? `${r.sign} ` : ''}
                        {formatRupiah(r.value)}
                    </dd>
                </div>
            ))}
            <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="font-semibold text-slate-900">Seharusnya di laci</dt>
                <dd className="text-lg font-bold tabular-nums text-slate-900">{formatRupiah(summary.expected)}</dd>
            </div>
            {diff !== null && (
                <div
                    className={cx(
                        'flex items-center justify-between gap-3 rounded-lg px-3 py-2',
                        diff === 0 ? 'bg-emerald-50 text-emerald-800' : diff < 0 ? 'bg-red-50 text-red-700' : 'bg-sky-50 text-sky-800',
                    )}
                >
                    <dt className="font-semibold">{diff === 0 ? 'Pas, tidak ada selisih' : diff < 0 ? 'Uang kurang' : 'Uang lebih'}</dt>
                    <dd className="font-bold tabular-nums">{diff === 0 ? '✓' : formatRupiah(Math.abs(diff))}</dd>
                </div>
            )}
        </dl>
    );
}
