import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../../components/Icon';
import Modal from '../../../components/Modal';
import { cx } from '../../../components/ui';
import { formatNumber, formatRupiah } from '../../../lib/format';
import { TYPE_STYLES } from '../../../lib/paymentTypes';

const MAX_SPLIT = 5;
let rid = 0;

/** Pecahan uang yang wajar di atas total: uang pas, lalu dibulatkan ke 5rb/10rb/50rb/100rb. */
function cashSuggestions(amount) {
    if (amount <= 0) return [];
    const ups = [5000, 10000, 20000, 50000, 100000].map((step) => Math.ceil(amount / step) * step);
    return [...new Set([amount, ...ups])].filter((v) => v >= amount).slice(0, 5);
}

/**
 * Dialog pembayaran. Bisa satu metode atau split (mis. sebagian tunai, sisanya QRIS).
 * Kembalian hanya dari tunai: total non-tunai tidak boleh melebihi total belanja.
 */
export default function PaymentModal({ show, total, methods, notes, onNotes, onClose, onSubmit, processing, error, errors }) {
    const [rows, setRows] = useState([]);
    const firstAmount = useRef(null);

    useEffect(() => {
        if (!show) return;
        const first = methods.find((m) => m.type === 'cash') ?? methods[0];
        setRows(total > 0 && first ? [{ rid: ++rid, method_id: first.id, amount: total, reference: '' }] : []);
        setTimeout(() => firstAmount.current?.select(), 50);
    }, [show]); // eslint-disable-line react-hooks/exhaustive-deps

    const method = (id) => methods.find((m) => m.id === id);
    const summary = useMemo(() => {
        const paid = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
        const nonCash = rows.filter((r) => method(r.method_id)?.type !== 'cash').reduce((s, r) => s + (Number(r.amount) || 0), 0);
        return { paid, nonCash, remaining: Math.max(0, total - paid), change: Math.max(0, paid - total) };
    }, [rows, total]); // eslint-disable-line react-hooks/exhaustive-deps

    const problem =
        total > 0 && rows.length === 0
            ? 'Pilih metode bayar.'
            : rows.some((r) => !(Number(r.amount) > 0))
              ? 'Isi nominal setiap pembayaran.'
              : summary.nonCash > total
                ? `Pembayaran non-tunai melebihi total. Kembalian hanya dari tunai.`
                : summary.paid < total
                  ? `Kurang ${formatRupiah(total - summary.paid)}.`
                  : total === 0 && summary.paid > 0
                    ? 'Total Rp 0, hapus pembayaran.'
                    : null;

    const update = (id, changes) => setRows((list) => list.map((r) => (r.rid === id ? { ...r, ...changes } : r)));
    const used = new Set(rows.map((r) => r.method_id));
    const addRow = () => {
        const next = methods.find((m) => !used.has(m.id));
        if (next) setRows((list) => [...list, { rid: ++rid, method_id: next.id, amount: summary.remaining, reference: '' }]);
    };

    const submit = (e) => {
        e.preventDefault();
        if (!problem && !processing) onSubmit(rows);
    };

    const rowError = (i) => errors[`payments.${i}.payment_method_id`] ?? errors[`payments.${i}.amount`] ?? errors[`payments.${i}.reference`];

    return (
        <Modal show={show} onClose={processing ? () => {} : onClose} maxWidth="max-w-xl">
            <form onSubmit={submit} noValidate className="flex max-h-[90vh] flex-col">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <div>
                        <p className="text-sm text-slate-500">Total bayar</p>
                        <p className="text-3xl font-bold tabular-nums text-slate-900">{formatRupiah(total)}</p>
                    </div>
                    <button type="button" onClick={onClose} disabled={processing} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                        <Icon name="x" className="h-5 w-5" />
                    </button>
                </div>

                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
                    {methods.length === 0 && (
                        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Belum ada metode bayar aktif. Tambahkan di menu Metode Bayar.</p>
                    )}

                    {rows.map((row, i) => {
                        const m = method(row.method_id);
                        const others = rows.filter((r) => r.rid !== row.rid).reduce((s, r) => s + (Number(r.amount) || 0), 0);
                        return (
                            <div key={row.rid} className={cx('rounded-xl border p-3', rowError(i) ? 'border-red-300 bg-red-50/40' : 'border-slate-200')}>
                                <div className="flex flex-wrap gap-1.5">
                                    {methods.map((opt) => {
                                        const taken = used.has(opt.id) && opt.id !== row.method_id;
                                        const style = TYPE_STYLES[opt.type] ?? TYPE_STYLES.cash;
                                        return (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                disabled={taken || processing}
                                                onClick={() => update(row.rid, { method_id: opt.id })}
                                                className={cx(
                                                    'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition disabled:opacity-40',
                                                    row.method_id === opt.id ? 'border-amber-400 bg-amber-50 text-slate-900 ring-1 ring-amber-300' : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                                                )}
                                            >
                                                <Icon name={style.icon} className="h-4 w-4" /> {opt.name}
                                            </button>
                                        );
                                    })}
                                    {rows.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => setRows((list) => list.filter((r) => r.rid !== row.rid))}
                                            className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                            aria-label="Hapus pembayaran ini"
                                        >
                                            <Icon name="trash" className="h-4 w-4" />
                                        </button>
                                    )}
                                </div>

                                {m?.bank_account && <p className="mt-2 text-xs text-slate-500">Ke rekening: {m.bank_account}</p>}

                                <div className="mt-3 flex gap-2">
                                    <div className="relative flex-1">
                                        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-sm text-slate-500">Rp</span>
                                        <input
                                            ref={i === 0 ? firstAmount : null}
                                            type="text"
                                            inputMode="numeric"
                                            value={row.amount === '' ? '' : formatNumber(row.amount)}
                                            onChange={(e) => {
                                                const d = e.target.value.replace(/\D/g, '').slice(0, 12);
                                                update(row.rid, { amount: d === '' ? '' : Number(d) });
                                            }}
                                            disabled={processing}
                                            className="block w-full rounded-lg border-slate-300 pl-10 text-lg font-semibold tabular-nums focus:border-amber-500 focus:ring-amber-500"
                                            aria-label="Nominal"
                                        />
                                    </div>
                                    {m && m.type !== 'cash' && (
                                        <input
                                            type="text"
                                            value={row.reference}
                                            maxLength={100}
                                            onChange={(e) => update(row.rid, { reference: e.target.value })}
                                            disabled={processing}
                                            placeholder="No. ref (opsional)"
                                            className="w-40 rounded-lg border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                                        />
                                    )}
                                </div>

                                {m?.type === 'cash' && (
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                        {cashSuggestions(Math.max(0, total - others)).map((v, idx) => (
                                            <button
                                                key={v}
                                                type="button"
                                                onClick={() => update(row.rid, { amount: v })}
                                                className={cx(
                                                    'rounded-md px-2.5 py-1 text-xs font-semibold tabular-nums',
                                                    Number(row.amount) === v ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                                                )}
                                            >
                                                {idx === 0 ? 'Uang pas' : formatNumber(v)}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {m && m.type !== 'cash' && summary.remaining > 0 && (
                                    <button type="button" onClick={() => update(row.rid, { amount: (Number(row.amount) || 0) + summary.remaining })} className="mt-2 text-xs font-semibold text-amber-700">
                                        Isi sisa {formatRupiah(summary.remaining)}
                                    </button>
                                )}
                                {rowError(i) && <p className="mt-2 text-xs text-red-600">{rowError(i)}</p>}
                            </div>
                        );
                    })}

                    {total > 0 && rows.length < Math.min(MAX_SPLIT, methods.length) && (
                        <button
                            type="button"
                            onClick={addRow}
                            disabled={processing}
                            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:border-amber-400 hover:bg-amber-50"
                        >
                            <Icon name="plus" className="h-4 w-4" /> Split: tambah metode bayar lain
                        </button>
                    )}

                    <div>
                        <label className="text-xs font-medium text-slate-500" htmlFor="trx-notes">
                            Catatan (opsional)
                        </label>
                        <input
                            id="trx-notes"
                            type="text"
                            value={notes}
                            maxLength={500}
                            onChange={(e) => onNotes(e.target.value)}
                            disabled={processing}
                            placeholder="Mis. pelanggan minta struk WA"
                            className="mt-1 w-full rounded-lg border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                        />
                    </div>
                </div>

                <div className="space-y-3 border-t border-slate-100 bg-slate-50 px-5 py-4">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                            <p className="text-slate-500">Dibayar</p>
                            <p className="text-lg font-semibold tabular-nums text-slate-900">{formatRupiah(summary.paid)}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-slate-500">{summary.remaining > 0 ? 'Kurang' : 'Kembalian'}</p>
                            <p className={cx('text-lg font-bold tabular-nums', summary.remaining > 0 ? 'text-red-600' : 'text-emerald-600')}>
                                {formatRupiah(summary.remaining > 0 ? summary.remaining : summary.change)}
                            </p>
                        </div>
                    </div>

                    {(error || (problem && summary.paid > 0)) && (
                        <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" /> {error ?? problem}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={!!problem || processing}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-lg font-bold text-white shadow-sm hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {processing ? 'Menyimpan…' : <><Icon name="check" className="h-5 w-5" /> Selesaikan Pembayaran</>}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
