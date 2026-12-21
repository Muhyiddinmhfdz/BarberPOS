import { useState } from 'react';
import MoneyInput from '../../components/crud/MoneyInput';
import { DatePicker } from '../../components/DatePicker';
import SourcePicker, { defaultSource } from '../../components/form/SourcePicker';
import { toast } from '../../components/Toast';
import { Button, Field, Textarea, cx } from '../../components/ui';
import { formatRupiah } from '../../lib/format';
import { http } from '../../lib/http';
import { cleanText } from '../../lib/sanitize';

/**
 * Catat pembayaran ke supplier untuk satu pembelian (lunas atau cicilan).
 * Dikirim via fetch JSON; catatan dibersihkan; try/catch; batas sisa tagihan dicek lagi di server.
 */
export default function PurchasePaymentForm({ purchase, funding, today, onCancel, onDone }) {
    const [data, setData] = useState({
        amount: purchase.remaining,
        paid_on: today < purchase.purchased_on ? purchase.purchased_on : today,
        ...defaultSource(funding, 'bank'),
        notes: '',
    });
    const [errors, setErrors] = useState({});
    const [failure, setFailure] = useState(null);
    const [processing, setProcessing] = useState(false);

    const set = (key, value) => {
        setData((d) => ({ ...d, [key]: value }));
        setErrors((e) => ({ ...e, [key]: undefined }));
    };
    const amount = Number(data.amount || 0);
    const over = amount > purchase.remaining;
    const quick = [{ label: 'Lunas', value: purchase.remaining }, ...(purchase.remaining >= 2 ? [{ label: '½', value: Math.round(purchase.remaining / 2) }] : [])];

    const submit = async (e) => {
        e.preventDefault();
        if (processing) return;
        if (amount < 1) return setErrors({ amount: 'Isi jumlah bayar.' });
        if (over) return setErrors({ amount: `Melebihi sisa tagihan (${formatRupiah(purchase.remaining)}).` });
        if (data.paid_from === 'bank' && !data.bank_account_id) return setErrors({ bank_account_id: 'Pilih rekening bank yang dipakai transfer.' });

        setProcessing(true);
        setErrors({});
        setFailure(null);
        try {
            const res = await http.post(route('purchases.payments.store', purchase.id), {
                amount,
                paid_on: data.paid_on,
                paid_from: data.paid_from,
                bank_account_id: data.paid_from === 'bank' ? data.bank_account_id : null,
                notes: cleanText(data.notes) || null,
            });
            toast.success(res.message);
            onDone?.(res.data);
        } catch (err) {
            if (err.isValidation) setErrors(err.errors);
            else setFailure(err.message);
        } finally {
            setProcessing(false);
        }
    };

    return (
        <form onSubmit={submit} className="space-y-4" noValidate>
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Bayar ke supplier</h3>
                <span className="text-xs text-slate-500">
                    Sisa tagihan <b className="tabular-nums text-slate-900">{formatRupiah(purchase.remaining)}</b>
                </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Jumlah bayar" error={errors.amount}>
                    <MoneyInput value={data.amount} onChange={(v) => set('amount', v)} aria-label="Jumlah bayar" autoFocus />
                    <div className="mt-1.5 flex gap-1.5">
                        {quick.map((q) => (
                            <button
                                key={q.label}
                                type="button"
                                onClick={() => set('amount', q.value)}
                                className={cx(
                                    'rounded-md px-2 py-0.5 text-xs font-medium ring-1',
                                    amount === q.value ? 'bg-amber-50 text-amber-800 ring-amber-300' : 'text-slate-600 ring-slate-200 hover:bg-slate-50',
                                )}
                            >
                                {q.label}
                            </button>
                        ))}
                        {amount > 0 && !over && amount < purchase.remaining && (
                            <span className="ml-auto self-center text-xs text-slate-500">Sisa nanti {formatRupiah(purchase.remaining - amount)}</span>
                        )}
                    </div>
                </Field>
                <Field label="Tanggal bayar" error={errors.paid_on}>
                    <div className="mt-1">
                        <DatePicker value={data.paid_on} onChange={(v) => set('paid_on', v ?? today)} min={purchase.purchased_on} max={today} today={today} clearable={false} />
                    </div>
                </Field>
            </div>

            <SourcePicker
                value={data.paid_from}
                bankAccountId={data.bank_account_id}
                onChange={(paidFrom, bankId) => {
                    set('paid_from', paidFrom);
                    set('bank_account_id', bankId);
                }}
                funding={funding}
                errors={errors}
            />

            <Field label="Catatan" error={errors.notes}>
                <Textarea rows={2} value={data.notes} onChange={(e) => set('notes', e.target.value)} maxLength={500} placeholder="Opsional, mis. transfer BCA / nomor bukti" />
            </Field>

            {failure && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">{failure}</p>}

            <div className="flex justify-end gap-3">
                <Button variant="secondary" onClick={onCancel} disabled={processing}>
                    Batal
                </Button>
                <Button type="submit" variant="accent" disabled={processing || amount < 1 || over}>
                    {processing ? 'Menyimpan...' : `Bayar ${formatRupiah(amount)}`}
                </Button>
            </div>
        </form>
    );
}
