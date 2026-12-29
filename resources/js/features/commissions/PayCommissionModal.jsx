import { useEffect, useRef, useState } from 'react';
import { DatePicker } from '../../components/DatePicker';
import SourcePicker, { defaultBank } from '../../components/form/SourcePicker';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { toast } from '../../components/Toast';
import { Button, Field, Textarea } from '../../components/ui';
import { rangeLabel } from '../../lib/date';
import { formatRupiah } from '../../lib/format';
import { http } from '../../lib/http';
import { cleanText } from '../../lib/sanitize';
import CommissionLines, { commissionGroups, signedRupiah } from './CommissionLines';

/**
 * Komisi satu kapster untuk satu periode: rincian per nota (startDetail) atau form bayar, bisa bolak-balik.
 * Selalu dibayar penuh sesuai rincian; server menghitung ulang dan menolak bila jumlahnya sudah berubah.
 */
export default function PayCommissionModal({ row, filters, banks, today, startDetail = false, onClose, onPaid, onChanged }) {
    const [state, setState] = useState({ loading: true, due: null, error: null });
    const [data, setData] = useState({ paid_on: today, bank_account_id: null, notes: '' });
    const [errors, setErrors] = useState({});
    const [failure, setFailure] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [detail, setDetail] = useState(startDetail);
    const current = useRef(null);
    const key = row ? `${row.barber_id}|${filters.from}|${filters.to}` : null;
    current.current = key;

    const load = async () => {
        const requested = key;
        setState((s) => ({ ...s, loading: true, error: null }));
        try {
            const res = await http.get(route('commissions.show', { barber: row.barber_id, from: filters.from, to: filters.to }));
            if (current.current === requested) setState({ loading: false, due: res.data, error: null });
        } catch (err) {
            if (current.current === requested) setState({ loading: false, due: null, error: err.message });
        }
    };

    useEffect(() => {
        if (!row) return; // sedang ditutup: biarkan isi terakhir selama animasi
        setState({ loading: true, due: null, error: null });
        setData({ paid_on: today, bank_account_id: defaultBank(banks), notes: '' });
        setErrors({});
        setFailure(null);
        setDetail(startDetail);
        load();
    }, [key]);

    const set = (name, value) => {
        setData((d) => ({ ...d, [name]: value }));
        setErrors((e) => ({ ...e, [name]: undefined }));
    };
    const { due } = state;
    const payable = (due?.total ?? 0) > 0;

    const submit = async (e) => {
        e.preventDefault();
        if (processing || !payable || detail) return;
        if (!data.bank_account_id) return setErrors({ bank_account_id: 'Pilih akun kas / bank sumber dana.' });

        setProcessing(true);
        setErrors({});
        setFailure(null);
        try {
            const res = await http.post(route('commissions.pay', row.barber_id), {
                from: filters.from,
                to: filters.to,
                amount: due.total,
                paid_on: data.paid_on,
                bank_account_id: data.bank_account_id,
                notes: cleanText(data.notes) || null,
            });
            toast.success(res.message);
            onPaid();
        } catch (err) {
            if (err.isValidation) {
                setErrors(err.errors);
                setFailure(err.errors.amount ?? err.errors.from ?? err.errors.to ?? null);
                if (err.errors.amount) load(); // jumlah berubah: tampilkan rincian terbaru
            } else {
                setFailure(err.message);
            }
        } finally {
            setProcessing(false);
        }
    };

    return (
        <Modal show={!!row} onClose={onClose} maxWidth="max-w-xl">
            <form onSubmit={submit} className="flex max-h-[92dvh] flex-col" noValidate>
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">Komisi {row?.barber}</h2>
                        <p className="text-sm text-slate-500">{rangeLabel(filters.from, filters.to)}</p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                        <Icon name="x" className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                    {state.loading && !due && <div className="h-40 animate-pulse rounded-lg bg-slate-100" />}
                    {state.error && (
                        <div className="py-8 text-center">
                            <p className="text-sm text-red-600">{state.error}</p>
                            <button type="button" onClick={load} className="mt-3 text-sm font-semibold text-slate-700 underline">
                                Coba lagi
                            </button>
                        </div>
                    )}
                    {!state.loading && !state.error && !due?.lines.length && <p className="py-8 text-center text-sm text-slate-500">Tidak ada komisi yang belum dibayar di periode ini.</p>}
                    {due?.lines.length > 0 && (
                        <>
                            {detail ? (
                                <CommissionLines
                                    lines={due.lines}
                                    onChanged={() => {
                                        load();
                                        onChanged();
                                    }}
                                />
                            ) : (
                                <div className="space-y-1.5 text-sm">
                                    {commissionGroups(due.lines).map((g) => (
                                        <p key={g.key} className="flex justify-between gap-3 text-slate-600">
                                            <span>
                                                {g.title} ({g.notes.length} nota)
                                            </span>
                                            <span className={g.amount < 0 ? 'tabular-nums text-red-600' : 'tabular-nums text-slate-900'}>{signedRupiah(g.amount)}</span>
                                        </p>
                                    ))}
                                    <button type="button" onClick={() => setDetail(true)} className="font-semibold text-amber-700 hover:underline">
                                        Lihat rincian per nota
                                    </button>
                                </div>
                            )}
                            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-3">
                                <span className="text-sm font-semibold text-slate-900">{detail ? 'Total komisi' : 'Total dibayar'}</span>
                                <span className="text-lg font-bold tabular-nums text-slate-900">{signedRupiah(due.total)}</span>
                            </div>
                            {payable && !detail && (
                                <>
                                    <SourcePicker value={data.bank_account_id} onChange={(id) => set('bank_account_id', id)} banks={banks} error={errors.bank_account_id} />
                                    <Field label="Tanggal bayar" error={errors.paid_on}>
                                        <div className="mt-1">
                                            <DatePicker value={data.paid_on} onChange={(v) => set('paid_on', v ?? today)} max={today} today={today} clearable={false} />
                                        </div>
                                    </Field>
                                    <Field label="Catatan" error={errors.notes}>
                                        <Textarea rows={2} value={data.notes} onChange={(e) => set('notes', e.target.value)} maxLength={500} placeholder="Opsional, mis. nomor bukti transfer" />
                                    </Field>
                                </>
                            )}
                            {!payable && (
                                <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">
                                    Belum ada yang perlu dibayar. Potongannya otomatis ikut di pembayaran berikutnya.
                                </p>
                            )}
                        </>
                    )}
                    {failure && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">{failure}</p>}
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
                    <Button variant="secondary" onClick={onClose} disabled={processing}>
                        {payable && !detail ? 'Batal' : 'Tutup'}
                    </Button>
                    {payable && detail && (
                        <Button key="to-pay" variant="accent" onClick={() => setDetail(false)}>
                            Lanjut bayar
                        </Button>
                    )}
                    {payable && !detail && (
                        <Button key="submit" type="submit" variant="accent" disabled={processing || state.loading || !banks.length}>
                            {processing ? 'Menyimpan...' : `Bayar ${formatRupiah(due.total)}`}
                        </Button>
                    )}
                </div>
            </form>
        </Modal>
    );
}
