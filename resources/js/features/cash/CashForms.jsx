import { useEffect, useState } from 'react';
import MoneyInput from '../../components/crud/MoneyInput';
import Modal from '../../components/Modal';
import { toast } from '../../components/Toast';
import { Button, Field, Input, cx } from '../../components/ui';
import { formatRupiah } from '../../lib/format';
import { http } from '../../lib/http';
import { sanitize } from '../../lib/sanitize';
import CashSummary from './CashSummary';

/** Kirim form kas via fetch JSON + sanitizer + try/catch. */
function useCashForm(initial, url, onDone) {
    const [data, setData] = useState(initial);
    const [errors, setErrors] = useState({});
    const [failure, setFailure] = useState(null);
    const [processing, setProcessing] = useState(false);

    const set = (key, value) => {
        setData((d) => ({ ...d, [key]: value }));
        setErrors((e) => ({ ...e, [key]: undefined }));
    };
    const reset = (values = initial) => {
        setData(values);
        setErrors({});
        setFailure(null);
    };
    const submit = async (e) => {
        e?.preventDefault();
        if (processing) return;
        setProcessing(true);
        setErrors({});
        setFailure(null);
        try {
            const res = await http.post(url, sanitize(data));
            toast.success(res.message);
            onDone?.(res.data);
        } catch (err) {
            if (err.isValidation) setErrors(err.errors);
            else setFailure(err.message);
        } finally {
            setProcessing(false);
        }
    };

    return { data, set, errors, failure, processing, submit, reset };
}

const Failure = ({ message }) => (message ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">{message}</p> : null);

/** Kartu buka kas (modal awal). */
export function OpenCashCard({ requireCash, onDone }) {
    const f = useCashForm({ opening_cash: '', notes: '' }, route('cash.open'), onDone);

    return (
        <form onSubmit={f.submit} className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200" noValidate>
            <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-2xl">🔒</span>
                <div>
                    <h2 className="text-lg font-semibold text-slate-900">Kas belum dibuka</h2>
                    <p className="text-sm text-slate-500">
                        Hitung uang di laci sebelum mulai melayani, lalu isi sebagai modal awal.
                        {requireCash && <b className="text-amber-700"> POS tidak bisa menerima pembayaran sebelum kas dibuka.</b>}
                    </p>
                </div>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label="Modal awal (uang di laci)" error={f.errors.opening_cash}>
                    <MoneyInput value={f.data.opening_cash} onChange={(v) => f.set('opening_cash', v)} placeholder="0" autoFocus />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {[0, 100000, 200000, 300000, 500000].map((n) => (
                            <button
                                key={n}
                                type="button"
                                onClick={() => f.set('opening_cash', n)}
                                className={cx(
                                    'rounded-full px-2.5 py-1 text-xs font-medium',
                                    f.data.opening_cash === n ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                                )}
                            >
                                {n ? formatRupiah(n) : 'Kosong'}
                            </button>
                        ))}
                    </div>
                </Field>
                <Field label="Catatan (opsional)" error={f.errors.notes}>
                    <Input value={f.data.notes} onChange={(e) => f.set('notes', e.target.value)} maxLength={255} placeholder="Mis. shift pagi" />
                </Field>
            </div>
            <div className="mt-4">
                <Failure message={f.failure} />
            </div>
            <div className="mt-4 flex justify-end">
                <Button type="submit" variant="accent" disabled={f.processing || f.data.opening_cash === ''}>
                    {f.processing ? 'Membuka…' : 'Buka kas'}
                </Button>
            </div>
        </form>
    );
}

/** Modal kas masuk / keluar manual. */
export function MovementModal({ type, onClose, onDone }) {
    const f = useCashForm({ type: type ?? 'in', amount: '', description: '' }, route('cash.movements.store'), (d) => {
        onDone(d);
        onClose();
    });
    useEffect(() => {
        if (type) f.reset({ type, amount: '', description: '' });
    }, [type]);
    const isIn = f.data.type === 'in';

    return (
        <Modal show={!!type} onClose={onClose} maxWidth="max-w-md">
            <form onSubmit={f.submit} noValidate>
                <div className="border-b border-slate-200 px-6 py-4">
                    <h2 className="text-lg font-semibold text-slate-900">{isIn ? 'Kas masuk' : 'Kas keluar'}</h2>
                    <p className="text-sm text-slate-500">{isIn ? 'Uang dimasukkan ke laci (mis. tambah uang kecil).' : 'Uang diambil dari laci (mis. setor ke owner).'}</p>
                </div>
                <div className="space-y-4 px-6 py-5">
                    <Field label="Nominal" error={f.errors.amount}>
                        <MoneyInput value={f.data.amount} onChange={(v) => f.set('amount', v)} placeholder="0" autoFocus />
                    </Field>
                    <Field label="Keterangan" error={f.errors.description}>
                        <Input
                            value={f.data.description}
                            onChange={(e) => f.set('description', e.target.value)}
                            maxLength={255}
                            placeholder={isIn ? 'Mis. tambah uang kembalian' : 'Mis. setor ke owner'}
                        />
                    </Field>
                    <p className="text-xs text-slate-500">Untuk biaya operasional (beli sabun, bayar listrik), catat di menu Pengeluaran agar masuk laporan laba rugi.</p>
                    <Failure message={f.failure} />
                </div>
                <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-3">
                    <Button variant="secondary" onClick={onClose}>
                        Batal
                    </Button>
                    <Button type="submit" variant={isIn ? 'primary' : 'danger'} disabled={f.processing || !f.data.amount || !f.data.description.trim()}>
                        {f.processing ? 'Menyimpan…' : 'Simpan'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

/** Modal tutup kas: hitung uang fisik, tampilkan selisih langsung. */
export function CloseCashModal({ session, show, onClose, onDone }) {
    const f = useCashForm({ counted_cash: '', notes: '' }, route('cash.close'), (d) => {
        onDone(d);
        onClose();
    });
    useEffect(() => {
        if (show) f.reset();
    }, [show]);
    const diff = f.data.counted_cash === '' ? null : Number(f.data.counted_cash) - session.summary.expected;

    return (
        <Modal show={show} onClose={onClose} maxWidth="max-w-lg">
            <form onSubmit={f.submit} className="flex max-h-[92vh] flex-col" noValidate>
                <div className="border-b border-slate-200 px-6 py-4">
                    <h2 className="text-lg font-semibold text-slate-900">Tutup kas</h2>
                    <p className="text-sm text-slate-500">Hitung semua uang tunai di laci, lalu isi jumlahnya.</p>
                </div>
                <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                    <CashSummary summary={session.summary} counted={f.data.counted_cash} />
                    <Field label="Uang tunai di laci (hasil hitung)" error={f.errors.counted_cash}>
                        <MoneyInput value={f.data.counted_cash} onChange={(v) => f.set('counted_cash', v)} placeholder="0" autoFocus />
                    </Field>
                    <Field label={diff ? 'Catatan selisih' : 'Catatan (opsional)'} error={f.errors.notes}>
                        <Input
                            value={f.data.notes}
                            onChange={(e) => f.set('notes', e.target.value)}
                            maxLength={255}
                            placeholder={diff ? 'Mis. kembalian salah hitung' : 'Opsional'}
                        />
                    </Field>
                    <Failure message={f.failure} />
                </div>
                <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-3">
                    <Button variant="secondary" onClick={onClose}>
                        Batal
                    </Button>
                    <Button type="submit" disabled={f.processing || f.data.counted_cash === ''}>
                        {f.processing ? 'Menutup…' : 'Tutup kas'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
