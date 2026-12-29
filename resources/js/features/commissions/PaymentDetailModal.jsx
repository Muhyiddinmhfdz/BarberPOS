import { useEffect, useRef, useState } from 'react';
import VoidForm from '../../components/form/VoidForm';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { Button } from '../../components/ui';
import { fullDate, rangeLabel } from '../../lib/date';
import { formatDateTime, formatRupiah } from '../../lib/format';
import { http } from '../../lib/http';
import CommissionLines from './CommissionLines';

const QUICK_REASONS = ['Salah pilih periode', 'Salah pilih akun', 'Transfer gagal / dikembalikan', 'Pembayaran dobel'];

/** Detail pembayaran komisi: rincian transaksi yang dibayar + batalkan dengan alasan. */
export default function PaymentDetailModal({ row, onClose, onChanged }) {
    const [state, setState] = useState({ data: null, error: null });
    const [voiding, setVoiding] = useState(false);
    const current = useRef(null);
    current.current = row?.id;

    const load = async () => {
        const requested = row.id;
        setState({ data: null, error: null });
        try {
            const res = await http.get(route('commissions.payments.show', requested));
            if (current.current === requested) setState({ data: res.data, error: null });
        } catch (err) {
            if (current.current === requested) setState({ data: null, error: err.message });
        }
    };

    useEffect(() => {
        if (!row) return; // sedang ditutup: biarkan isi terakhir selama animasi
        setVoiding(false);
        load();
    }, [row?.id]);

    const p = state.data ?? row;

    return (
        <Modal show={!!row} onClose={onClose} maxWidth="max-w-xl">
            {p && (
                <div className="flex max-h-[92dvh] flex-col">
                    <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
                        <div>
                            <h2 className="text-lg font-semibold text-slate-900">
                                {p.barber} · {formatRupiah(p.amount)}
                            </h2>
                            <p className="text-sm text-slate-500">Periode {rangeLabel(p.period_from, p.period_to)}</p>
                        </div>
                        <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                            <Icon name="x" className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                        {p.voided && (
                            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">
                                <p className="font-semibold">Dibatalkan{p.voided_at && ` ${formatDateTime(p.voided_at)}`}</p>
                                {p.voided_by && <p className="text-xs">oleh {p.voided_by}</p>}
                                <p className="mt-1">Alasan: {p.void_reason}</p>
                            </div>
                        )}
                        <dl className="grid grid-cols-2 gap-3 text-sm">
                            {[
                                ['Tanggal bayar', fullDate(p.paid_on)],
                                ['Dibayar dari', p.source],
                                ['Dicatat oleh', p.user ?? '-'],
                                ['Catatan', p.notes || '-'],
                            ].map(([label, value]) => (
                                <div key={label}>
                                    <dt className="text-xs text-slate-500">{label}</dt>
                                    <dd className="font-medium text-slate-900">{value}</dd>
                                </div>
                            ))}
                        </dl>
                        {state.error && (
                            <p className="text-sm text-red-600">
                                {state.error}{' '}
                                <button type="button" onClick={load} className="font-semibold underline">
                                    Coba lagi
                                </button>
                            </p>
                        )}
                        {!state.data && !state.error && <div className="h-32 animate-pulse rounded-lg bg-slate-100" />}
                        {state.data && <CommissionLines lines={state.data.lines} onChanged={load} />}
                    </div>

                    {state.data && !p.voided && (
                        <div className="border-t border-slate-200 px-6 py-4">
                            {voiding ? (
                                <VoidForm
                                    url={route('commissions.payments.void', p.id)}
                                    title={`Batalkan pembayaran ${formatRupiah(p.amount)}?`}
                                    description="Komisinya kembali belum dibayar. Data pembayaran tetap tersimpan dengan tanda batal."
                                    quickReasons={QUICK_REASONS}
                                    onCancel={() => setVoiding(false)}
                                    onDone={(data) => {
                                        setState({ data, error: null });
                                        setVoiding(false);
                                        onChanged();
                                    }}
                                />
                            ) : (
                                <div className="flex justify-end">
                                    <Button variant="secondary" onClick={() => setVoiding(true)}>
                                        Batalkan pembayaran
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </Modal>
    );
}
