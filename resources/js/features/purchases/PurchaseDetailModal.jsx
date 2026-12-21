import { useEffect, useState } from 'react';
import VoidForm from '../../components/form/VoidForm';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { shortDate } from '../../lib/date';
import { formatNumber, formatRupiah } from '../../lib/format';
import { http } from '../../lib/http';

const QUICK_REASONS = ['Salah input jumlah', 'Salah input harga', 'Barang diretur ke supplier', 'Pembelian dobel'];

/** Detail pembelian + batalkan (stok dikurangi lagi). */
export default function PurchaseDetailModal({ id, onClose, onVoided }) {
    const [state, setState] = useState({ loading: false, data: null, error: null });
    const [voiding, setVoiding] = useState(false);

    const load = async () => {
        setState({ loading: true, data: null, error: null });
        try {
            const res = await http.get(route('purchases.show', id));
            setState({ loading: false, data: res.data, error: null });
        } catch (err) {
            setState({ loading: false, data: null, error: err.message });
        }
    };

    useEffect(() => {
        setVoiding(false);
        if (id) load();
    }, [id]);

    const p = state.data;

    return (
        <Modal show={!!id} onClose={onClose} maxWidth="max-w-xl">
            <div className="flex max-h-[90vh] flex-col">
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
                    <div>
                        <h2 className="font-mono text-lg font-semibold text-slate-900">{p?.number ?? 'Pembelian'}</h2>
                        {p && (
                            <p className="text-sm text-slate-500">
                                {shortDate(p.purchased_on)} · {p.supplier ?? 'Tanpa supplier'} · oleh {p.user}
                            </p>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        {p && (
                            <span
                                className={
                                    p.voided
                                        ? 'rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700'
                                        : 'rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700'
                                }
                            >
                                {p.voided ? 'Batal' : 'Selesai'}
                            </span>
                        )}
                        <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                            <Icon name="x" className="h-5 w-5" />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-5">
                    {state.loading && <p className="py-10 text-center text-sm text-slate-500">Memuat…</p>}
                    {state.error && (
                        <div className="py-8 text-center">
                            <p className="text-sm text-red-600">{state.error}</p>
                            <button type="button" onClick={load} className="mt-3 text-sm font-semibold text-slate-700 underline">
                                Coba lagi
                            </button>
                        </div>
                    )}
                    {p && (
                        <div className="space-y-4">
                            {p.voided && (
                                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">
                                    <p className="font-semibold">Dibatalkan {p.voided_at_local}</p>
                                    <p className="text-xs">oleh {p.voided_by}</p>
                                    <p className="mt-1">Alasan: {p.void_reason}</p>
                                </div>
                            )}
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
                                    {p.lines.map((l, i) => (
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
                                            Total
                                        </td>
                                        <td className="pt-2 text-right text-base font-bold tabular-nums">{formatRupiah(p.total)}</td>
                                    </tr>
                                </tfoot>
                            </table>
                            <dl className="grid gap-2 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2">
                                <div>
                                    <dt className="text-xs text-slate-500">Dibayar dari</dt>
                                    <dd className="font-medium text-slate-800">{p.paid_from_label}</dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-slate-500">Dicatat</dt>
                                    <dd className="font-medium text-slate-800">{p.created_at_local}</dd>
                                </div>
                                {p.notes && (
                                    <div className="sm:col-span-2">
                                        <dt className="text-xs text-slate-500">Catatan</dt>
                                        <dd className="whitespace-pre-line text-slate-800">{p.notes}</dd>
                                    </div>
                                )}
                            </dl>
                        </div>
                    )}
                </div>

                {p && !p.voided && (
                    <div className="border-t border-slate-200 p-4">
                        {voiding ? (
                            <VoidForm
                                url={route('purchases.void', p.id)}
                                title={`Batalkan pembelian ${p.number}?`}
                                description="Stok produk dikurangi lagi sesuai jumlah pembelian ini. Data tetap tersimpan dengan tanda Batal."
                                quickReasons={QUICK_REASONS}
                                onCancel={() => setVoiding(false)}
                                onDone={(data) => {
                                    setState({ loading: false, data, error: null });
                                    setVoiding(false);
                                    onVoided?.();
                                }}
                            />
                        ) : (
                            <button
                                type="button"
                                onClick={() => setVoiding(true)}
                                className="w-full rounded-xl border border-red-200 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                            >
                                Batalkan pembelian
                            </button>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    );
}
