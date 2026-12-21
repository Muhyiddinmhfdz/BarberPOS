import { useEffect, useRef, useState } from 'react';
import { http } from '../../lib/http';
import { cleanText } from '../../lib/sanitize';
import { toast } from '../Toast';
import { cx } from '../ui';

/**
 * Form pembatalan (void) dengan alasan wajib + alasan cepat.
 * Dipakai untuk transaksi POS dan pembelian. Dikirim via fetch JSON, teks dibersihkan, try/catch.
 */
export default function VoidForm({ url, title, description, quickReasons = [], onCancel, onDone }) {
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
            const res = await http.post(url, { reason: clean });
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
                <p className="text-sm font-semibold text-slate-900">{title}</p>
                <p className="text-xs text-slate-500">{description}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
                {quickReasons.map((q) => (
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
