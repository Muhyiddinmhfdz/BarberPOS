import { useState } from 'react';
import Icon from '../../../components/Icon';
import Modal from '../../../components/Modal';
import { cx } from '../../../components/ui';
import { formatDateTime, formatRupiah } from '../../../lib/format';
import { removeCashOpening } from '../../offline/cashOpening';
import { isUnsent, removeEntry } from '../../offline/queue';

const STATUS = {
    pending: { label: 'Menunggu', className: 'bg-amber-100 text-amber-800' },
    failed: { label: 'Ditolak', className: 'bg-red-100 text-red-700' },
    synced: { label: 'Terkirim', className: 'bg-emerald-100 text-emerald-700' },
};

/** Daftar transaksi offline di perangkat ini: kirim, lihat alasan ditolak, cetak ulang struk. */
export default function SyncModal({ show, onClose, offline, canRemove, onReceipt }) {
    const { online, syncing, entries, unsent, elsewhere, opening, openingUnsent, sync } = offline;
    const [error, setError] = useState(null);
    const list = [...entries].sort((a, b) => Number(isUnsent(b)) - Number(isUnsent(a)) || b.sold_at.localeCompare(a.sold_at));
    const otherOutlets = [...new Set(elsewhere.map((e) => e.outlet.name))].join(', ');

    const attempt = async (action) => {
        setError(null);
        try {
            await action();
        } catch (e) {
            console.warn(e);
            setError('Penyimpanan perangkat bermasalah. Coba lagi.');
        }
    };
    const remove = (entry) =>
        window.confirm(`Hapus transaksi ${entry.receipt.number} (${formatRupiah(entry.receipt.total)}) dari perangkat? Transaksi ini tidak akan pernah tercatat di server.`) &&
        attempt(() => removeEntry(entry.uuid));

    const removeOpening = () =>
        window.confirm(`Hapus pembukaan kas offline (${formatRupiah(opening.opening_cash)}) dari perangkat? Kas harus dibuka ulang di menu Kas.`) &&
        attempt(() => removeCashOpening(opening.outlet_id));

    return (
        <Modal show={show} onClose={onClose} maxWidth="max-w-lg">
            <div className="flex max-h-[90dvh] flex-col">
                <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-3.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                        <Icon name="sync" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 className="font-semibold text-slate-900">Transaksi offline</h2>
                        <p className="text-xs text-slate-500">{unsent ? `${unsent} belum terkirim ke server` : 'Semua transaksi sudah terkirim'}</p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                        <Icon name="x" className="h-5 w-5" />
                    </button>
                </div>

                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                    {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
                    {elsewhere.length > 0 && (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                            {elsewhere.length} transaksi milik outlet {otherOutlets} juga belum terkirim. Pindah ke outlet itu untuk mengirimnya.
                        </p>
                    )}
                    {openingUnsent && (
                        <div className="rounded-lg p-3 text-sm ring-1 ring-slate-200">
                            <p className="font-semibold text-slate-900">Buka kas · modal {formatRupiah(opening.opening_cash)}</p>
                            <p className="mt-0.5 text-xs text-slate-500">{opening.cashier} · belum terkirim, dikirim sebelum transaksi</p>
                            {opening.error && <p className="mt-2 text-xs text-red-600">{opening.error}</p>}
                            {opening.error && canRemove && (
                                <button type="button" onClick={removeOpening} className="mt-2 py-1 text-xs font-semibold text-red-600 hover:text-red-700">
                                    Hapus
                                </button>
                            )}
                        </div>
                    )}
                    {list.length === 0 && !openingUnsent && <p className="py-10 text-center text-sm text-slate-500">Belum ada transaksi offline di perangkat ini.</p>}
                    <ul className="space-y-2">
                        {list.map((entry) => {
                            const status = STATUS[entry.status];
                            return (
                                <li key={entry.uuid} className="rounded-lg p-3 ring-1 ring-slate-200">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="break-all font-mono text-xs font-semibold text-slate-900">{entry.receipt.number}</p>
                                            <p className="mt-0.5 text-xs text-slate-500">
                                                {formatDateTime(entry.sold_at)} · {entry.receipt.cashier}
                                            </p>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <p className="font-semibold tabular-nums text-slate-900">{formatRupiah(entry.receipt.total)}</p>
                                            <span className={cx('mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold', status.className)}>{status.label}</span>
                                        </div>
                                    </div>
                                    {entry.error && isUnsent(entry) && <p className="mt-2 text-xs text-red-600">{entry.error}</p>}
                                    {entry.status === 'synced' && entry.receipt.sync_notes?.map((note) => <p key={note} className="mt-2 text-xs text-amber-700">{note}</p>)}
                                    <div className="mt-2 flex gap-4 text-xs font-semibold">
                                        <button type="button" onClick={() => onReceipt(entry.receipt)} className="py-1 text-slate-600 hover:text-slate-900">
                                            Lihat struk
                                        </button>
                                        {entry.status === 'failed' && canRemove && (
                                            <button type="button" onClick={() => remove(entry)} className="py-1 text-red-600 hover:text-red-700">
                                                Hapus
                                            </button>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                <div className="border-t border-slate-200 p-4">
                    <button
                        type="button"
                        disabled={(!unsent && !openingUnsent) || !online || syncing}
                        onClick={() => attempt(() => sync({ manual: true }))}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                        <Icon name="sync" className={cx('h-5 w-5', syncing && 'animate-spin')} />
                        {syncing ? 'Mengirim…' : !online ? 'Menunggu koneksi' : 'Kirim sekarang'}
                    </button>
                </div>
            </div>
        </Modal>
    );
}
