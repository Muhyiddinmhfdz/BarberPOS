import { useEffect, useState } from 'react';
import MoneyInput from '../../components/crud/MoneyInput';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { toast } from '../../components/Toast';
import { Button, Field, Input, cx } from '../../components/ui';
import { http } from '../../lib/http';
import { sanitize } from '../../lib/sanitize';
import { formatNumber } from '../../lib/format';

const MODES = [
    { value: 'in', label: 'Tambah', icon: 'arrow-up', hint: 'Barang masuk di luar pembelian (stok awal, bonus, retur dari pelanggan).' },
    { value: 'out', label: 'Kurangi', icon: 'arrow-down', hint: 'Barang keluar bukan karena dijual (rusak, hilang, dipakai sendiri).' },
    { value: 'opname', label: 'Stok opname', icon: 'layers', hint: 'Isi jumlah hasil hitung fisik di rak. Selisihnya dicatat otomatis.' },
];

/** Penyesuaian stok satu produk (tambah / kurangi / opname). Dikirim via fetch JSON + sanitizer + try/catch. */
export default function AdjustStockModal({ product, onClose, onSaved }) {
    const [data, setData] = useState({ mode: 'in', quantity: '', unit_cost: '', notes: '' });
    const [errors, setErrors] = useState({});
    const [failure, setFailure] = useState(null);
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        if (product) {
            setData({ mode: 'in', quantity: '', unit_cost: '', notes: '' });
            setErrors({});
            setFailure(null);
        }
    }, [product?.id]);

    if (!product) return <Modal show={false} onClose={onClose} />;

    const set = (key, value) => {
        setData((d) => ({ ...d, [key]: value }));
        setErrors((e) => ({ ...e, [key]: undefined }));
    };
    const qty = Number(data.quantity || 0);
    const after = data.mode === 'in' ? product.stock + qty : data.mode === 'out' ? product.stock - qty : data.quantity === '' ? product.stock : qty;
    const mode = MODES.find((m) => m.value === data.mode);

    const submit = async (e) => {
        e.preventDefault();
        if (processing) return;
        setProcessing(true);
        setErrors({});
        setFailure(null);
        try {
            const payload = sanitize({ ...data, unit_cost: data.mode === 'in' && data.unit_cost !== '' ? data.unit_cost : null });
            const res = await http.post(route('stocks.adjust', product.id), payload);
            toast.success(res.message);
            onSaved?.(res.data);
            onClose();
        } catch (err) {
            if (err.isValidation) setErrors(err.errors);
            else setFailure(err.message);
        } finally {
            setProcessing(false);
        }
    };

    return (
        <Modal show onClose={() => !processing && onClose()} maxWidth="max-w-lg">
            <form onSubmit={submit} noValidate>
                <div className="border-b border-slate-200 px-6 py-4">
                    <h2 className="text-lg font-semibold text-slate-900">Sesuaikan stok</h2>
                    <p className="text-sm text-slate-500">
                        {product.name} · stok sekarang <b className="text-slate-800">{formatNumber(product.stock)}</b>
                    </p>
                </div>

                <div className="space-y-4 px-6 py-5">
                    <div className="grid grid-cols-3 gap-2">
                        {MODES.map((m) => (
                            <button
                                key={m.value}
                                type="button"
                                onClick={() => set('mode', m.value)}
                                className={cx(
                                    'flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-sm font-semibold transition',
                                    data.mode === m.value
                                        ? 'border-amber-400 bg-amber-50 text-amber-900 ring-1 ring-amber-400'
                                        : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                                )}
                            >
                                <Icon name={m.icon} className="h-5 w-5" />
                                {m.label}
                            </button>
                        ))}
                    </div>
                    <p className="-mt-1 text-xs text-slate-500">{mode.hint}</p>

                    <Field label={data.mode === 'opname' ? 'Jumlah hasil hitung fisik' : 'Jumlah'} error={errors.quantity}>
                        <Input type="number" min={data.mode === 'opname' ? 0 : 1} value={data.quantity} onChange={(e) => set('quantity', e.target.value)} autoFocus required />
                    </Field>

                    {data.mode === 'in' && (
                        <Field label="Harga modal per unit (opsional)" error={errors.unit_cost} hint="Isi agar harga modal (HPP) ikut diperbarui. Kosongkan untuk bonus/retur.">
                            <MoneyInput value={data.unit_cost} onChange={(v) => set('unit_cost', v)} placeholder={formatNumber(product.cost)} />
                        </Field>
                    )}

                    <Field label={data.mode === 'in' ? 'Keterangan (opsional)' : 'Alasan'} error={errors.notes}>
                        <Input
                            value={data.notes}
                            onChange={(e) => set('notes', e.target.value)}
                            maxLength={255}
                            placeholder={data.mode === 'in' ? 'Mis. stok awal' : data.mode === 'out' ? 'Mis. botol pecah' : 'Mis. opname akhir bulan'}
                        />
                    </Field>

                    <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 text-sm">
                        <span className="text-slate-500">Stok setelah disimpan</span>
                        <span className="flex items-center gap-2 font-semibold tabular-nums">
                            <span className="text-slate-400">{formatNumber(product.stock)}</span>
                            <Icon name="chevron-right" className="h-4 w-4 text-slate-300" />
                            <span className={after < 0 ? 'text-red-600' : 'text-slate-900'}>{formatNumber(after)}</span>
                        </span>
                    </div>

                    {failure && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">{failure}</p>}
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-3">
                    <Button variant="secondary" onClick={onClose} disabled={processing}>
                        Batal
                    </Button>
                    <Button type="submit" disabled={processing || data.quantity === ''}>
                        {processing ? 'Menyimpan...' : 'Simpan'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
