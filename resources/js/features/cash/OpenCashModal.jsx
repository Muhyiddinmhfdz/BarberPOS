import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { Button, Field, Input, InputError, cx } from '../../components/ui';
import { formatNumber, formatRupiah } from '../../lib/format';
import { sanitize } from '../../lib/sanitize';

const EMPTY = { opening_cash: '', notes: '' };
const MAX_CASH = 1000000000; // sama dengan OpenCashRequest

const PRESETS = [0, 50000, 100000, 200000, 300000, 500000];

export function OpenCashHeading({ title, subtitle }) {
    return (
        <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <Icon name="cash" className="h-5 w-5" />
            </span>
            <div className="min-w-0">
                <h2 className="font-semibold text-slate-900">{title}</h2>
                <p className="text-xs text-slate-500">{subtitle}</p>
            </div>
        </div>
    );
}

/** Isian modal awal + catatan. Dipakai kartu di halaman Kas dan modal wajib buka kas. */
export function OpeningCashFields({ data, set, errors = {} }) {
    return (
        <>
            <div>
                <label className={cx('block cursor-text rounded-xl bg-slate-900 px-5 py-4 ring-2 transition focus-within:ring-amber-400', errors.opening_cash ? 'ring-red-500' : 'ring-transparent')}>
                    <span className="text-xs font-medium uppercase tracking-wide text-slate-400">Modal awal di laci</span>
                    <span className="mt-1 flex items-baseline gap-2">
                        <span className="text-lg font-semibold text-amber-400">Rp</span>
                        <input
                            type="text"
                            inputMode="numeric"
                            autoFocus
                            value={data.opening_cash === '' ? '' : formatNumber(data.opening_cash)}
                            onChange={(e) => {
                                const digits = e.target.value.replace(/\D/g, '').slice(0, 12);
                                set('opening_cash', digits === '' ? '' : Number(digits));
                            }}
                            placeholder="0"
                            aria-invalid={Boolean(errors.opening_cash)}
                            className="w-full min-w-0 border-0 bg-transparent p-0 text-3xl font-bold tabular-nums text-white placeholder:text-slate-600 focus:ring-0"
                        />
                    </span>
                </label>
                <InputError message={errors.opening_cash} />
                <div className="mt-3 grid grid-cols-3 gap-2">
                    {PRESETS.map((n) => (
                        <button
                            key={n}
                            type="button"
                            onClick={() => set('opening_cash', n)}
                            className={cx(
                                'rounded-lg border px-2 py-2.5 text-sm font-semibold tabular-nums transition',
                                data.opening_cash === n ? 'border-amber-400 bg-amber-50 text-slate-900 ring-1 ring-amber-300' : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                            )}
                        >
                            {n ? formatNumber(n) : 'Kosong'}
                        </button>
                    ))}
                </div>
            </div>
            <Field error={errors.notes}>
                <Input value={data.notes} onChange={(e) => set('notes', e.target.value)} maxLength={255} placeholder="Catatan, mis. shift pagi (opsional)" aria-label="Catatan" className="text-sm" />
            </Field>
        </>
    );
}

/**
 * Modal buka kas (isi modal awal), online maupun offline.
 * required: tidak bisa ditutup sebelum diisi; exit = jalan keluar lain (mis. ke dashboard, logout).
 * onSubmit(data) menyimpan dan melempar error bila gagal.
 */
export default function OpenCashModal({ show, required = false, online = true, onClose, onSubmit, exit }) {
    const [data, setData] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [failure, setFailure] = useState(null);
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        if (!show) return;
        setData(EMPTY);
        setErrors({});
        setFailure(null);
    }, [show]);

    const set = (key, value) => {
        setData((d) => ({ ...d, [key]: value }));
        setErrors((e) => ({ ...e, [key]: undefined }));
    };

    const submit = async (e) => {
        e.preventDefault();
        if (processing) return;
        if (data.opening_cash === '') return setErrors({ opening_cash: 'Modal awal wajib diisi. Pilih Kosong kalau laci tidak ada uangnya.' });
        if (data.opening_cash > MAX_CASH) return setErrors({ opening_cash: `Modal awal maksimal ${formatRupiah(MAX_CASH)}.` });
        setProcessing(true);
        setErrors({});
        setFailure(null);
        try {
            await onSubmit(sanitize(data));
        } catch (err) {
            console.warn('Buka kas gagal.', err);
            if (err.isValidation) setErrors(err.errors);
            else setFailure(err.name === 'HttpError' ? err.message : 'Kas gagal disimpan. Silakan coba lagi.');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <Modal show={show} onClose={required ? () => {} : onClose} maxWidth="max-w-md">
            <form onSubmit={submit} noValidate className="flex max-h-[92dvh] flex-col overflow-hidden rounded-xl">
                <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-3.5">
                    <OpenCashHeading title="Buka kas" subtitle="Hitung dulu uang di laci, lalu isi di sini." />
                    {!required && (
                        <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Tutup">
                            <Icon name="x" className="h-5 w-5" />
                        </button>
                    )}
                </div>

                <div className="min-h-0 space-y-4 overflow-y-auto p-5">
                    <OpeningCashFields data={data} set={set} errors={errors} />
                    {!online && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Lagi offline. Disimpan di perangkat dulu, nanti terkirim sendiri.</p>}
                    {failure && (
                        <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" /> {failure}
                        </p>
                    )}
                </div>

                <div className="border-t border-slate-200 px-5 py-4">
                    <Button type="submit" variant="accent" disabled={processing} className="w-full py-3 text-base">
                        {processing ? 'Membuka…' : 'Buka kas'}
                    </Button>
                    {required && exit && <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">{exit}</div>}
                </div>
            </form>
        </Modal>
    );
}
