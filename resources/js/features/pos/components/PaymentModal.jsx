import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../../components/Icon';
import Modal from '../../../components/Modal';
import { cx } from '../../../components/ui';
import { formatNumber, formatRupiah } from '../../../lib/format';
import { TYPE_STYLES } from '../../../lib/paymentTypes';
import BarberPicker from './BarberPicker';
import CustomerPicker from './CustomerPicker';
import DiscountPicker from './DiscountPicker';

const MAX_SPLIT = 5;
let rid = 0;

/** Pecahan uang yang wajar di atas total: uang pas, lalu dibulatkan ke 5rb/10rb/50rb/100rb. */
function cashSuggestions(amount) {
    if (amount <= 0) return [];
    const ups = [5000, 10000, 20000, 50000, 100000].map((step) => Math.ceil(amount / step) * step);
    return [...new Set([amount, ...ups])].filter((v) => v >= amount).slice(0, 5);
}

/**
 * Dialog pembayaran.
 * Kiri: daftar pesanan + pilihan diskon dari master (per item & per transaksi).
 * Kanan: pembayaran, bisa satu metode atau split (mis. sebagian tunai, sisanya QRIS).
 * Kembalian hanya dari tunai: total non-tunai tidak boleh melebihi total belanja.
 */
export default function PaymentModal({
    show,
    totals,
    discounts,
    selected,
    onDiscounts,
    customer,
    onCustomer,
    barbers,
    barberId,
    onBarber,
    customersUrl,
    canCreateCustomer,
    methods,
    online,
    notes,
    onNotes,
    onClose,
    onSubmit,
    processing,
    error,
    errors,
}) {
    const total = totals.total;
    const [rows, setRows] = useState([]);
    const firstAmount = useRef(null);
    const lastTotal = useRef(total);

    useEffect(() => {
        if (!show) return;
        const first = methods.find((m) => m.type === 'cash') ?? methods[0];
        setRows(total > 0 && first ? [{ rid: ++rid, method_id: first.id, amount: total, reference: '' }] : []);
        lastTotal.current = total;
        setTimeout(() => firstAmount.current?.select(), 50);
    }, [show]); // eslint-disable-line react-hooks/exhaustive-deps

    // Total berubah karena diskon: nominal yang masih sama dengan total lama ikut disesuaikan.
    useEffect(() => {
        if (!show) return;
        const previous = lastTotal.current;
        lastTotal.current = total;
        setRows((list) => {
            if (total === 0) return [];
            if (list.length === 0) {
                const first = methods.find((m) => m.type === 'cash') ?? methods[0];
                return first ? [{ rid: ++rid, method_id: first.id, amount: total, reference: '' }] : [];
            }
            return list.length === 1 && Number(list[0].amount) === previous ? [{ ...list[0], amount: total }] : list;
        });
    }, [total]); // eslint-disable-line react-hooks/exhaustive-deps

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

    const saved = totals.itemDiscount + totals.discount;
    const subtitle = [`${totals.count} item`, customer?.name].filter(Boolean).join(' · ');

    return (
        <Modal show={show} onClose={processing ? () => {} : onClose} maxWidth="max-w-5xl">
            <form onSubmit={submit} noValidate className="flex max-h-[92dvh] flex-col overflow-hidden rounded-xl">
                {/* Header */}
                <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-3.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                        <Icon name="wallet" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 className="font-semibold text-slate-900">Pembayaran</h2>
                        <p className="truncate text-xs text-slate-500">{subtitle}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={processing}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                        aria-label="Tutup"
                    >
                        <Icon name="x" className="h-5 w-5" />
                    </button>
                </div>

                <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:overflow-hidden">
                    {/* Kiri: pelanggan, kapster, pesanan, diskon */}
                    <div className="space-y-4 bg-slate-50 p-3 sm:p-5 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-slate-200">
                        <Card title="Pelanggan & Kapster">
                            <div className="space-y-2 p-3">
                                <CustomerPicker url={customersUrl} canCreate={canCreateCustomer} customer={customer} onChange={onCustomer} disabled={processing} />
                                {errors.customer_id && <p className="text-xs text-red-600">{errors.customer_id}</p>}
                                {totals.lines.some((l) => l.type === 'service') && (
                                    <BarberPicker
                                        barbers={barbers}
                                        value={barberId || ''}
                                        onChange={onBarber}
                                        error={Object.entries(errors).find(([k]) => k.endsWith('.barber_id'))?.[1]}
                                    />
                                )}
                            </div>
                        </Card>

                        <OrderSummary totals={totals} discounts={discounts} selected={selected} onChange={onDiscounts} errors={errors} disabled={processing} />
                    </div>

                    {/* Kanan: total & pembayaran */}
                    <div className="space-y-4 p-3 sm:p-5 lg:min-h-0 lg:overflow-y-auto">
                        <div className="rounded-xl bg-slate-900 px-5 py-4 text-white">
                            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Total tagihan</p>
                            <p className="mt-0.5 text-3xl font-bold tabular-nums">{formatRupiah(total)}</p>
                            {saved > 0 && (
                                <p className="mt-1 text-xs text-emerald-300">
                                    Hemat {formatRupiah(saved)} dari {formatRupiah(totals.subtotal)}
                                </p>
                            )}
                        </div>

                        {methods.length === 0 && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Belum ada metode bayar aktif. Tambahkan di menu Metode Bayar.</p>}
                        {total === 0 && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Total Rp 0, tidak perlu pembayaran.</p>}

                        {rows.map((row, i) => {
                            const m = method(row.method_id);
                            const others = rows.filter((r) => r.rid !== row.rid).reduce((s, r) => s + (Number(r.amount) || 0), 0);
                            return (
                                <div
                                    key={row.rid}
                                    className={cx('space-y-3', rows.length > 1 && 'rounded-xl border p-3', rowError(i) ? 'border-red-300 bg-red-50/40' : 'border-slate-200')}
                                >
                                    <div className="flex items-center justify-between">
                                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{rows.length > 1 ? `Pembayaran ${i + 1}` : 'Metode bayar'}</p>
                                        {rows.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => setRows((list) => list.filter((r) => r.rid !== row.rid))}
                                                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-slate-400 hover:bg-red-50 hover:text-red-600"
                                            >
                                                <Icon name="trash" className="h-3.5 w-3.5" /> Hapus
                                            </button>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                        {methods.map((opt) => {
                                            const taken = used.has(opt.id) && opt.id !== row.method_id;
                                            const style = TYPE_STYLES[opt.type] ?? TYPE_STYLES.cash;
                                            const active = row.method_id === opt.id;
                                            return (
                                                <button
                                                    key={opt.id}
                                                    type="button"
                                                    disabled={taken || processing}
                                                    onClick={() => update(row.rid, { method_id: opt.id })}
                                                    title={opt.bank_account ?? opt.name}
                                                    className={cx(
                                                        'flex min-w-0 flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-semibold transition disabled:opacity-40',
                                                        active
                                                            ? 'border-amber-400 bg-amber-50 text-slate-900 ring-1 ring-amber-300'
                                                            : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                                                    )}
                                                >
                                                    <Icon name={style.icon} className={cx('h-5 w-5', active ? 'text-amber-600' : 'text-slate-400')} />
                                                    <span className="w-full truncate text-center">{opt.name}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {!online && m && m.type !== 'cash' && (
                                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Sedang offline: pastikan uang sudah masuk ke rekening sebelum menyelesaikan.</p>
                                    )}
                                    {m?.bank_account && <p className="-mt-1 text-xs text-slate-500">Ke rekening {m.bank_account}</p>}

                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-medium text-slate-400">Rp</span>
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
                                                className="block w-full rounded-lg border-slate-300 py-2.5 pl-11 text-xl font-bold tabular-nums focus:border-amber-500 focus:ring-amber-500"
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
                                                className="w-36 rounded-lg border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                                            />
                                        )}
                                    </div>

                                    {m?.type === 'cash' && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {cashSuggestions(Math.max(0, total - others)).map((v, idx) => (
                                                <button
                                                    key={v}
                                                    type="button"
                                                    onClick={() => update(row.rid, { amount: v })}
                                                    className={cx(
                                                        'rounded-full px-3 py-1 text-xs font-semibold tabular-nums transition',
                                                        Number(row.amount) === v ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                                                    )}
                                                >
                                                    {idx === 0 ? 'Uang pas' : formatNumber(v)}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {m && m.type !== 'cash' && summary.remaining > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => update(row.rid, { amount: (Number(row.amount) || 0) + summary.remaining })}
                                            className="text-xs font-semibold text-amber-700 hover:underline"
                                        >
                                            Isi sisa {formatRupiah(summary.remaining)}
                                        </button>
                                    )}
                                    {rowError(i) && <p className="text-xs text-red-600">{rowError(i)}</p>}
                                </div>
                            );
                        })}

                        {total > 0 && rows.length < Math.min(MAX_SPLIT, methods.length) && (
                            <button
                                type="button"
                                onClick={addRow}
                                disabled={processing}
                                className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 py-2 text-sm font-medium text-slate-500 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800"
                            >
                                <Icon name="plus" className="h-4 w-4" /> Split pembayaran
                            </button>
                        )}

                        <div>
                            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="trx-notes">
                                Catatan <span className="font-normal normal-case tracking-normal text-slate-400">(opsional)</span>
                            </label>
                            <input
                                id="trx-notes"
                                type="text"
                                value={notes}
                                maxLength={500}
                                onChange={(e) => onNotes(e.target.value)}
                                disabled={processing}
                                placeholder="Mis. pelanggan minta struk WA"
                                className="mt-1.5 w-full rounded-lg border-slate-300 text-sm focus:border-amber-500 focus:ring-amber-500"
                            />
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6 sm:py-3.5">
                    {error && (
                        <p role="alert" className="mb-3 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" /> {error}
                        </p>
                    )}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="flex flex-1 gap-8">
                            <div>
                                <p className="text-xs text-slate-500">Dibayar</p>
                                <p className="text-lg font-semibold tabular-nums text-slate-900">{formatRupiah(summary.paid)}</p>
                            </div>
                            <div>
                                <p className="text-xs text-slate-500">{summary.remaining > 0 ? 'Kurang' : 'Kembalian'}</p>
                                <p className={cx('text-lg font-bold tabular-nums', summary.remaining > 0 ? 'text-red-600' : 'text-emerald-600')}>
                                    {formatRupiah(summary.remaining > 0 ? summary.remaining : summary.change)}
                                </p>
                            </div>
                        </div>
                        {!error && problem && <p className="text-sm font-medium text-amber-700 sm:text-right">{problem}</p>}
                        <button
                            type="submit"
                            disabled={!!problem || processing}
                            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-8 py-3 text-base font-bold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-[18rem]"
                        >
                            {processing ? (
                                'Menyimpan…'
                            ) : (
                                <>
                                    <Icon name="check" className="h-5 w-5" /> Selesaikan Pembayaran
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </form>
        </Modal>
    );
}

function Card({ title, aside, children }) {
    return (
        <section className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
                {aside}
            </div>
            {children}
        </section>
    );
}

/** Daftar pesanan, diskon item & transaksi (dari master), dan total. */
function OrderSummary({ totals, discounts, selected, onChange, errors, disabled }) {
    const itemOptions = discounts.filter((d) => d.scope === 'item');
    const trxOptions = discounts.filter((d) => d.scope === 'transaction');
    const setItem = (key, id) => onChange({ ...selected, items: { ...selected.items, [key]: id ? Number(id) : '' } });
    const afterItems = totals.subtotal - totals.itemDiscount;

    return (
        <Card title={`Pesanan · ${totals.count} item`} aside={discounts.length === 0 && <span className="text-xs text-slate-400">Belum ada master diskon</span>}>
            <ul className="divide-y divide-slate-100">
                {totals.lines.map((line, i) => {
                    const err = errors[`items.${i}.discount_id`];
                    return (
                        <li key={line.key} className="px-4 py-3">
                            <div className="flex items-start gap-3">
                                <span
                                    className={cx(
                                        'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md',
                                        line.type === 'service' ? 'bg-sky-50 text-sky-600' : 'bg-violet-50 text-violet-600',
                                    )}
                                >
                                    <Icon name={line.type === 'service' ? 'scissors' : 'cube'} className="h-4 w-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium leading-snug text-slate-900">{line.name}</p>
                                    <p className="text-xs tabular-nums text-slate-500">
                                        {line.quantity} × {formatRupiah(line.price)}
                                    </p>
                                    {itemOptions.length > 0 && (
                                        <div className="mt-1.5">
                                            <DiscountPicker
                                                title="Diskon item"
                                                subtitle={`${line.name} · ${line.quantity} × ${formatRupiah(line.price)} = ${formatRupiah(line.subtotal)}`}
                                                value={line.discountRef?.id ?? ''}
                                                options={itemOptions}
                                                base={line.subtotal}
                                                onChange={(id) => setItem(line.key, id)}
                                                disabled={disabled}
                                                error={err}
                                                placeholder="Diskon"
                                            />
                                        </div>
                                    )}
                                    {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
                                </div>
                                <div className="text-right">
                                    <p className="font-semibold tabular-nums text-slate-900">{formatRupiah(line.total)}</p>
                                    {line.discount > 0 && <p className="text-xs tabular-nums text-slate-400 line-through">{formatRupiah(line.subtotal)}</p>}
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ul>

            <div className="space-y-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-sm">
                <SummaryRow label="Subtotal" value={formatRupiah(totals.subtotal)} />
                {totals.itemDiscount > 0 && <SummaryRow label="Diskon item" value={`-${formatRupiah(totals.itemDiscount)}`} className="text-emerald-700" />}
                {trxOptions.length > 0 && (
                    <div className="flex items-center justify-between gap-3">
                        <DiscountPicker
                            title="Diskon transaksi"
                            subtitle={`Memotong total setelah diskon item: ${formatRupiah(afterItems)}`}
                            value={totals.transactionDiscount?.id ?? ''}
                            options={trxOptions}
                            base={afterItems}
                            onChange={(id) => onChange({ ...selected, transaction: id ? Number(id) : '' })}
                            disabled={disabled}
                            error={errors.discount_id}
                            placeholder="Diskon transaksi"
                        />
                        {totals.discount > 0 && <span className="tabular-nums text-emerald-700">-{formatRupiah(totals.discount)}</span>}
                    </div>
                )}
                {errors.discount_id && <p className="text-xs text-red-600">{errors.discount_id}</p>}
                <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                    <span className="font-semibold text-slate-900">Total</span>
                    <span className="text-lg font-bold tabular-nums text-slate-900">{formatRupiah(totals.total)}</span>
                </div>
            </div>
        </Card>
    );
}

function SummaryRow({ label, value, className }) {
    return (
        <div className={cx('flex items-center justify-between text-slate-600', className)}>
            <span>{label}</span>
            <span className="tabular-nums">{value}</span>
        </div>
    );
}
