import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { toast } from '../../components/Toast';
import { cx } from '../../components/ui';
import { formatDateTime, formatRupiah } from '../../lib/format';
import { http } from '../../lib/http';
import VoidForm from '../../components/form/VoidForm';
import { Receipt } from '../pos/components/ReceiptModal';
import { usePrinter } from '../pos/hooks/usePrinter';
import ShareReceipt from './ShareReceipt';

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
            <div className="flex max-h-[90dvh] flex-col">
                <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-3.5">
                    <span className={cx('flex h-9 w-9 items-center justify-center rounded-lg', r?.voided ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-700')}>
                        <Icon name="receipt" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 className="truncate font-semibold text-slate-900">{r?.number ?? 'Detail transaksi'}</h2>
                        {r && <p className="text-xs text-slate-500">{formatDateTime(r.paid_at)}</p>}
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
                                    <p className="font-semibold">Dibatalkan {formatDateTime(r.voided_at)}</p>
                                    <p className="text-xs">oleh {r.voided_by ?? '-'}</p>
                                    <p className="mt-1">Alasan: {r.void_reason}</p>
                                </div>
                            )}
                            {r.offline_number && (
                                <div className={cx('rounded-lg px-4 py-3 text-sm ring-1', r.sync_notes.length ? 'bg-amber-50 text-amber-900 ring-amber-200' : 'bg-white text-slate-600 ring-slate-200')}>
                                    <p className="font-semibold">Dibuat saat offline</p>
                                    <p className="text-xs">
                                        Dikirim {formatDateTime(r.synced_at)} oleh {r.synced_by ?? '-'}
                                        {r.offline_number !== r.number && ` · nomor di struk pelanggan ${r.offline_number}`}
                                    </p>
                                    {r.sync_notes.length > 0 && (
                                        <ul className="mt-2 list-disc space-y-1 pl-4">
                                            {r.sync_notes.map((note) => (
                                                <li key={note}>{note}</li>
                                            ))}
                                        </ul>
                                    )}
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
                                url={route('transactions.void', r.id)}
                                title={`Batalkan transaksi ${r.number}?`}
                                description={
                                    <>
                                        Total {formatRupiah(r.total)} tidak lagi dihitung di laporan, stok produk dikembalikan. Transaksi tetap tersimpan dengan tanda <b>Batal</b>.
                                    </>
                                }
                                quickReasons={QUICK_REASONS}
                                onCancel={() => setVoiding(false)}
                                onDone={(data) => {
                                    setState({ loading: false, data, error: null });
                                    setVoiding(false);
                                    onVoided?.();
                                }}
                            />
                        ) : (
                            <div className="space-y-2">
                                <ShareReceipt receipt={r} />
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
