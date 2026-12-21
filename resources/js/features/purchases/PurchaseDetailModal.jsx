import { useEffect, useRef, useState } from 'react';
import VoidForm from '../../components/form/VoidForm';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { cx } from '../../components/ui';
import { shortDate } from '../../lib/date';
import { formatNumber, formatRupiah } from '../../lib/format';
import { http } from '../../lib/http';
import PurchasePaymentForm from './PurchasePaymentForm';

const QUICK_REASONS = ['Salah input jumlah', 'Salah input harga', 'Barang diretur ke supplier', 'Pembelian dobel'];
const PAYMENT_REASONS = ['Salah input nominal', 'Pembayaran dobel', 'Transfer gagal / dikembalikan'];

export const PAYMENT_BADGE = {
    unpaid: 'bg-amber-100 text-amber-800',
    partial: 'bg-sky-100 text-sky-800',
    paid: 'bg-emerald-100 text-emerald-700',
};

/**
 * Detail pembelian: barang, status & riwayat pembayaran ke supplier, bayar (lunas/cicil), batalkan pembayaran,
 * batalkan pembelian (hanya bila belum ada pembayaran aktif).
 *
 * Agar terasa instan: `summary` (baris tabel / hasil simpan) langsung ditampilkan dan form bayar langsung dibuka,
 * sementara rincian (barang, riwayat pembayaran) dimuat di belakang dengan placeholder setinggi isi aslinya.
 */
export default function PurchaseDetailModal({ id, summary, onClose, onChanged, sources, today, startPaying = false }) {
    const [state, setState] = useState({ loading: false, data: null, error: null });
    const [mode, setMode] = useState(null); // null | 'pay' | 'void' | { voidPayment: id }
    const current = useRef(id);
    current.current = id;

    const load = async () => {
        const requested = id;
        setState((s) => ({ ...s, loading: true, error: null }));
        try {
            const res = await http.get(route('purchases.show', requested));
            if (current.current === requested) setState({ loading: false, data: res.data, error: null });
        } catch (err) {
            if (current.current === requested) setState((s) => ({ ...s, loading: false, error: err.message }));
        }
    };

    useEffect(() => {
        if (!id) return; // sedang ditutup: biarkan isi terakhir selama animasi
        const full = summary?.lines ? summary : null; // hasil simpan sudah lengkap → tidak perlu fetch
        setState({ loading: !full, data: full, error: null });
        setMode(startPaying && summary && !summary.voided && summary.remaining > 0 ? 'pay' : null);
        if (!full) load();
    }, [id]);

    const p = state.data ?? (summary?.id === id ? summary : null);
    const full = !!state.data;
    const updated = (data) => {
        setState({ loading: false, data, error: null });
        setMode(null);
        onChanged?.();
    };
    const activePayments = p?.payments?.filter((x) => !x.voided) ?? [];

    return (
        <Modal show={!!id} onClose={onClose} maxWidth="max-w-2xl">
            <div className="flex max-h-[92vh] flex-col">
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
                    <div>
                        <h2 className="font-mono text-lg font-semibold text-slate-900">{p?.number ?? 'Pembelian'}</h2>
                        {p && (
                            <p className="text-sm text-slate-500">
                                {shortDate(p.purchased_on)} · {p.supplier ?? 'Tanpa supplier'}
                                {p.user && ` · oleh ${p.user}`}
                            </p>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        {p &&
                            (p.voided ? (
                                <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">Batal</span>
                            ) : (
                                <span className={cx('rounded-full px-2.5 py-0.5 text-xs font-semibold', PAYMENT_BADGE[p.payment_status])}>{p.payment_label}</span>
                            ))}
                        <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                            <Icon name="x" className="h-5 w-5" />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-5">
                    {!p && state.loading && <Skeleton />}
                    {state.error && (
                        <div className="py-8 text-center">
                            <p className="text-sm text-red-600">{state.error}</p>
                            <button type="button" onClick={load} className="mt-3 text-sm font-semibold text-slate-700 underline">
                                Coba lagi
                            </button>
                        </div>
                    )}
                    {p && (
                        <div className="space-y-5">
                            {p.voided && (
                                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">
                                    <p className="font-semibold">Dibatalkan {p.voided_at_local}</p>
                                    <p className="text-xs">oleh {p.voided_by}</p>
                                    <p className="mt-1">Alasan: {p.void_reason}</p>
                                </div>
                            )}

                            {/* Barang */}
                            <table className="w-full text-sm">
                                <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="pb-2">Produk</th>
                                        <th className="pb-2 text-right">Jumlah</th>
                                        <th className="pb-2 text-right">Harga</th>
                                        <th className="pb-2 text-right">Subtotal</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {!p.lines &&
                                        Array.from({ length: Math.min(p.items?.split(', ').length || 1, 8) }, (_, i) => (
                                            <tr key={i}>
                                                <td colSpan={4} className="py-2">
                                                    <Bar className="h-5" />
                                                </td>
                                            </tr>
                                        ))}
                                    {p.lines?.map((l, i) => (
                                        <tr key={i}>
                                            <td className="py-2 font-medium text-slate-900">{l.product}</td>
                                            <td className="py-2 text-right tabular-nums">{formatNumber(l.quantity)}</td>
                                            <td className="py-2 text-right tabular-nums text-slate-600">{formatRupiah(l.unit_cost)}</td>
                                            <td className="py-2 text-right font-medium tabular-nums">{formatRupiah(l.subtotal)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="border-t-2 border-slate-900">
                                        <td colSpan={3} className="pt-2 font-semibold">
                                            Total pembelian
                                        </td>
                                        <td className="pt-2 text-right text-base font-bold tabular-nums">{formatRupiah(p.total)}</td>
                                    </tr>
                                </tfoot>
                            </table>

                            {/* Ringkasan pembayaran */}
                            {!p.voided && (
                                <div className="grid grid-cols-3 gap-2 text-center">
                                    <Box label="Total" value={formatRupiah(p.total)} />
                                    <Box label="Sudah dibayar" value={formatRupiah(p.paid_amount)} tone="text-emerald-700" />
                                    <Box
                                        label={p.remaining > 0 ? 'Sisa hutang' : 'Sisa'}
                                        value={p.remaining > 0 ? formatRupiah(p.remaining) : 'Lunas'}
                                        tone={p.remaining > 0 ? 'text-amber-700' : 'text-emerald-700'}
                                        hint={p.due_on && p.remaining > 0 ? `Jatuh tempo ${shortDate(p.due_on)}` : null}
                                        alert={p.overdue}
                                    />
                                </div>
                            )}

                            {/* Riwayat pembayaran */}
                            <div>
                                <h3 className="mb-2 text-sm font-semibold text-slate-900">Riwayat pembayaran</h3>
                                {!p.payments ? (
                                    <Bar className="h-14" />
                                ) : p.payments.length ? (
                                    <ul className="divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
                                        {p.payments.map((pay) => (
                                            <li key={pay.id} className="px-3 py-2.5 text-sm">
                                                <div className="flex items-center justify-between gap-3">
                                                    <div className="min-w-0">
                                                        <p className={cx('font-medium', pay.voided ? 'text-slate-400 line-through' : 'text-slate-900')}>
                                                            {shortDate(pay.paid_on)} · {pay.paid_from}
                                                        </p>
                                                        <p className="truncate text-xs text-slate-500">
                                                            oleh {pay.user}
                                                            {pay.notes && ` · ${pay.notes}`}
                                                        </p>
                                                        {pay.voided && (
                                                            <p className="text-xs text-red-600">
                                                                Dibatalkan oleh {pay.voided_by}: {pay.void_reason}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span
                                                            className={cx(
                                                                'whitespace-nowrap font-semibold tabular-nums',
                                                                pay.voided ? 'text-slate-400 line-through' : 'text-slate-900',
                                                            )}
                                                        >
                                                            {formatRupiah(pay.amount)}
                                                        </span>
                                                        {!pay.voided && !p.voided && mode === null && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setMode({ voidPayment: pay.id })}
                                                                className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                                                title="Batalkan pembayaran ini"
                                                                aria-label="Batalkan pembayaran"
                                                            >
                                                                <Icon name="x" className="h-4 w-4" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                {mode?.voidPayment === pay.id && (
                                                    <div className="mt-3">
                                                        <VoidForm
                                                            url={route('purchases.payments.void', [p.id, pay.id])}
                                                            title={`Batalkan pembayaran ${formatRupiah(pay.amount)}?`}
                                                            description="Sisa tagihan ke supplier bertambah lagi. Data pembayaran tetap tersimpan dengan tanda batal."
                                                            quickReasons={PAYMENT_REASONS}
                                                            onCancel={() => setMode(null)}
                                                            onDone={updated}
                                                        />
                                                    </div>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">Belum ada pembayaran ke supplier.</p>
                                )}
                            </div>

                            {!full && <Bar className="h-16" />}
                            {full && (
                                <dl className="grid gap-2 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2">
                                    <div>
                                        <dt className="text-xs text-slate-500">Dicatat</dt>
                                        <dd className="font-medium text-slate-800">{p.created_at_local}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-slate-500">Jatuh tempo</dt>
                                        <dd className={cx('font-medium', p.overdue ? 'text-red-600' : 'text-slate-800')}>
                                            {p.due_on ? shortDate(p.due_on) : '-'}
                                            {p.overdue && ' (lewat)'}
                                        </dd>
                                    </div>
                                    {p.notes && (
                                        <div className="sm:col-span-2">
                                            <dt className="text-xs text-slate-500">Catatan</dt>
                                            <dd className="whitespace-pre-line text-slate-800">{p.notes}</dd>
                                        </div>
                                    )}
                                </dl>
                            )}
                        </div>
                    )}
                </div>

                {p && !p.voided && (
                    <div className="border-t border-slate-200 p-4">
                        {mode === 'pay' && <PurchasePaymentForm purchase={p} sources={sources} today={today} onCancel={() => setMode(null)} onDone={updated} />}
                        {mode === 'void' && (
                            <VoidForm
                                url={route('purchases.void', p.id)}
                                title={`Batalkan pembelian ${p.number}?`}
                                description="Stok produk dikurangi lagi sesuai jumlah pembelian ini. Data tetap tersimpan dengan tanda Batal."
                                quickReasons={QUICK_REASONS}
                                onCancel={() => setMode(null)}
                                onDone={updated}
                            />
                        )}
                        {(mode === null || typeof mode === 'object') && (
                            <div className="flex flex-col gap-2 sm:flex-row">
                                {p.remaining > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setMode('pay')}
                                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-sm font-semibold text-slate-900 hover:bg-amber-300"
                                    >
                                        <Icon name="wallet" className="h-4 w-4" /> Bayar ke supplier
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setMode('void')}
                                    disabled={!full || activePayments.length > 0}
                                    title={activePayments.length > 0 ? 'Batalkan semua pembayarannya dulu' : undefined}
                                    className="flex-1 rounded-xl border border-red-200 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-transparent"
                                >
                                    Batalkan pembelian
                                </button>
                            </div>
                        )}
                        {mode === null && activePayments.length > 0 && (
                            <p className="mt-2 text-center text-xs text-slate-500">Pembelian yang sudah dibayar baru bisa dibatalkan setelah pembayarannya dibatalkan.</p>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    );
}

/** Placeholder abu-abu berdenyut selama rincian dimuat. */
function Bar({ className }) {
    return <div className={cx('animate-pulse rounded-lg bg-slate-100', className)} />;
}

function Skeleton() {
    return (
        <div className="space-y-4">
            <Bar className="h-24" />
            <Bar className="h-16" />
            <Bar className="h-14" />
        </div>
    );
}

function Box({ label, value, tone = 'text-slate-900', hint, alert }) {
    return (
        <div className={cx('rounded-lg px-2 py-2.5 ring-1', alert ? 'bg-red-50 ring-red-200' : 'bg-slate-50 ring-slate-200')}>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
            <p className={cx('mt-0.5 font-semibold tabular-nums', tone)}>{value}</p>
            {hint && <p className={cx('text-[11px]', alert ? 'font-medium text-red-600' : 'text-slate-500')}>{hint}</p>}
        </div>
    );
}
