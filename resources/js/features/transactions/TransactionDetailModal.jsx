import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { toast } from '../../components/Toast';
import { cx } from '../../components/ui';
import { formatRupiah } from '../../lib/format';
import { http } from '../../lib/http';
import { cleanText } from '../../lib/sanitize';
import { Receipt } from '../pos/components/ReceiptModal';
import { usePrinter } from '../pos/hooks/usePrinter';

const QUICK_REASONS = ['Salah input item', 'Salah metode bayar', 'Pelanggan batal', 'Transaksi dobel'];

/**
 * Detail transaksi dari riwayat: struk, cetak ulang (Bluetooth / browser) dan void.
 * Data diambil lewat JavaScript (GET transactions.show), void lewat POST transactions.void.
 */
export default function TransactionDetailModal({ id, onClose, onVoided }) {
    const [state, setState] = useState({ loading: true, data: null, error: null });
    const [voiding, setVoiding] = useState(false);
    const printer = usePrinter();

    const load = async () => {
        setState((s) => ({ ...s, loading: true, error: null }));
        try {
            const { data } = await http.get(route('transactions.show', id));
            setState({ loading: false, data, error: null });
        } catch (e) {
            setState({ loading: false, data: null, error: e.message });
        }
    };

    useEffect(() => {
        if (id) {
            setVoiding(false);
            load();
        }
    }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

    const r = state.data;

    const printBluetooth = async () => {
        if (await printer.printReceipt(r, { connectIfNeeded: true, reprint: true })) toast.success(`Struk ${r.number} dicetak ulang.`);
        else if (printer.error) toast.error(printer.error);
    };

    return (
        <Modal show={!!id} onClose={onClose} maxWidth="max-w-md">
            <div className="flex max-h-[90vh] flex-col">
                <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-3.5">
                    <span className={cx('flex h-9 w-9 items-center justify-center rounded-lg', r?.voided ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-700')}>
                        <Icon name="receipt" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 className="truncate font-semibold text-slate-900">{r?.number ?? 'Detail transaksi'}</h2>
                        {r && <p className="text-xs text-slate-500">{r.paid_at_local}</p>}
                    </div>
                    {r && <StatusBadge voided={r.voided} />}
                    <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                        <Icon name="x" className="h-5 w-5" />
                    </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-4">
                    {state.loading && <p className="py-16 text-center text-sm text-slate-400">Memuat transaksi…</p>}
                    {state.error && (
                        <div className="py-12 text-center">
                            <p className="text-sm text-red-600">{state.error}</p>
                            <button type="button" onClick={load} className="mt-3 text-sm font-semibold text-amber-700 hover:underline">
                                Coba lagi
                            </button>
                        </div>
                    )}
                    {r && !state.loading && (
                        <div className="space-y-3">
                            {r.voided && (
                                <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
                                    <p className="font-semibold">Dibatalkan {r.voided_at_local}</p>
                                    <p className="text-xs">oleh {r.voided_by ?? '-'}</p>
                                    <p className="mt-1">Alasan: {r.void_reason}</p>
                                </div>
                            )}
                            <Receipt receipt={r} />
                        </div>
                    )}
                </div>

                {r && !state.loading && (
                    <div className="border-t border-slate-200 p-4">
                        {voiding ? (
                            <VoidForm
                                transaction={r}
                                onCancel={() => setVoiding(false)}
                                onDone={(data) => {
                                    setState({ loading: false, data, error: null });
                                    setVoiding(false);
                                    onVoided?.();
                                }}
                            />
                        ) : (
                            <div className="space-y-2">
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => (printer.supported ? printBluetooth() : window.print())}
                                        disabled={printer.status === 'printing' || printer.status === 'connecting'}
                                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                                    >
                                        <Icon name="printer" className="h-4 w-4" />
                                        {printer.status === 'printing' ? 'Mencetak…' : printer.status === 'connecting' ? 'Menghubungkan…' : 'Cetak ulang'}
                                    </button>
                                    {!r.void_block && (
                                        <button
                                            type="button"
                                            onClick={() => setVoiding(true)}
                                            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-50 py-2.5 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
                                        >
                                            <Icon name="x" className="h-4 w-4" /> Batalkan (void)
                                        </button>
                                    )}
                                </div>
                                {printer.supported && (
                                    <button type="button" onClick={() => window.print()} className="w-full text-center text-xs text-slate-500 hover:text-slate-700 hover:underline">
                                        Cetak lewat browser (USB / PDF)
                                    </button>
                                )}
                                {r.void_block && !r.voided && <p className="text-center text-xs text-slate-400">{r.void_block}</p>}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    );
}

export function StatusBadge({ voided }) {
    return (
        <span
            className={cx(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
                voided ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200',
            )}
        >
            {voided ? 'Batal' : 'Selesai'}
        </span>
    );
}

/** Form alasan void: dikirim lewat JavaScript, dibersihkan di browser & server, try/catch. */
function VoidForm({ transaction, onCancel, onDone }) {
    const [reason, setReason] = useState('');
    const [error, setError] = useState(null);
    const [processing, setProcessing] = useState(false);
    const input = useRef(null);

    useEffect(() => {
        setTimeout(() => input.current?.focus(), 50);
    }, []);

    const submit = async (e) => {
        e.preventDefault();
        if (processing) return;
        const clean = cleanText(reason);
        if (clean.length < 5) return setError('Tulis alasan pembatalan (minimal 5 huruf).');

        setProcessing(true);
        setError(null);
        try {
            const res = await http.post(route('transactions.void', transaction.id), { reason: clean });
            toast.success(res.message);
            onDone(res.data);
        } catch (err) {
            setError(err.errors?.reason ?? err.message);
        } finally {
            setProcessing(false);
        }
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-3">
            <div>
                <p className="text-sm font-semibold text-slate-900">Batalkan transaksi {transaction.number}?</p>
                <p className="text-xs text-slate-500">
                    Total {formatRupiah(transaction.total)} tidak lagi dihitung di laporan. Transaksi tetap tersimpan dengan tanda <b>Batal</b>.
                </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
                {QUICK_REASONS.map((q) => (
                    <button
                        key={q}
                        type="button"
                        onClick={() => setReason(q)}
                        className={cx('rounded-full px-2.5 py-1 text-xs font-medium', reason === q ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200')}
                    >
                        {q}
                    </button>
                ))}
            </div>
            <textarea
                ref={input}
                rows={2}
                value={reason}
                maxLength={500}
                onChange={(e) => {
                    setReason(e.target.value);
                    setError(null);
                }}
                placeholder="Alasan pembatalan…"
                className={cx('w-full rounded-lg text-sm focus:border-red-400 focus:ring-red-400', error ? 'border-red-400' : 'border-slate-300')}
                aria-invalid={!!error}
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <div className="flex gap-2">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={processing}
                    className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                    Kembali
                </button>
                <button type="submit" disabled={processing} className="flex-1 rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60">
                    {processing ? 'Membatalkan…' : 'Ya, batalkan'}
                </button>
            </div>
        </form>
    );
}
