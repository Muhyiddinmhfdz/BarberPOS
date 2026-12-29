import { useEffect, useMemo, useState } from 'react';
import MoneyInput from '../../components/crud/MoneyInput';
import FormModal from '../../components/datatable/FormModal';
import { DatePicker } from '../../components/DatePicker';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { toast } from '../../components/Toast';
import { Button, Field, Input, Select, Textarea, cx } from '../../components/ui';
import { formatNumber, formatRupiah } from '../../lib/format';
import { http } from '../../lib/http';
import { cleanText } from '../../lib/sanitize';
import { supplierForm } from './supplierForm';

const empty = (today) => ({ supplier_id: '', purchased_on: today, due_on: null, notes: '', items: [] });

/**
 * Catat pembelian: pilih supplier, tanggal, produk (jumlah + harga beli), jatuh tempo (opsional).
 * Pembayaran ke supplier dicatat terpisah (di detail pembelian), bisa dicicil.
 * Dikirim via fetch JSON; teks dibersihkan; try/catch; error per baris ditampilkan di baris itu.
 */
export default function PurchaseFormModal({ show, onClose, onSaved, options, today }) {
    const [data, setData] = useState(() => empty(today));
    const [suppliers, setSuppliers] = useState(options.suppliers);
    const [errors, setErrors] = useState({});
    const [failure, setFailure] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [query, setQuery] = useState('');
    const [newSupplier, setNewSupplier] = useState(false);

    useEffect(() => {
        if (show) {
            setData(empty(today));
            setErrors({});
            setFailure(null);
            setQuery('');
        }
    }, [show]);
    useEffect(() => setSuppliers(options.suppliers), [options.suppliers]);

    const products = options.products;
    const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
    const chosen = new Set(data.items.map((i) => i.product_id));
    const matches = products.filter((p) => !chosen.has(p.id) && p.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8);
    const total = data.items.reduce((sum, i) => sum + Number(i.quantity || 0) * Number(i.unit_cost || 0), 0);
    const dirty = data.items.length > 0 || data.supplier_id !== '' || data.notes !== '';

    const set = (key, value) => {
        setData((d) => ({ ...d, [key]: value }));
        setErrors((e) => ({ ...e, [key]: undefined }));
    };
    const addProduct = (p) => {
        setData((d) => ({ ...d, items: [...d.items, { product_id: p.id, quantity: 1, unit_cost: p.cost || '' }] }));
        setQuery('');
        setErrors((e) => ({ ...e, items: undefined }));
    };
    const setItem = (index, key, value) => {
        setData((d) => ({ ...d, items: d.items.map((it, i) => (i === index ? { ...it, [key]: value } : it)) }));
        setErrors((e) => ({ ...e, [`items.${index}.${key}`]: undefined }));
    };
    const removeItem = (index) => setData((d) => ({ ...d, items: d.items.filter((_, i) => i !== index) }));

    const close = () => {
        if (processing) return;
        if (dirty && !window.confirm('Pembelian belum disimpan. Tutup tanpa menyimpan?')) return;
        onClose();
    };

    const submit = async (e) => {
        e.preventDefault();
        if (processing) return;
        setProcessing(true);
        setErrors({});
        setFailure(null);
        try {
            const payload = {
                supplier_id: data.supplier_id || null,
                purchased_on: data.purchased_on,
                due_on: data.due_on || null,
                notes: cleanText(data.notes) || null,
                items: data.items.map((i) => ({ product_id: i.product_id, quantity: Number(i.quantity), unit_cost: Number(i.unit_cost || 0) })),
            };
            const res = await http.post(route('purchases.store'), payload);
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
        <>
            <Modal show={show} onClose={close} maxWidth="max-w-3xl">
                <form onSubmit={submit} className="flex max-h-[92dvh] flex-col" noValidate>
                    <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
                        <div>
                            <h2 className="text-lg font-semibold text-slate-900">Catat Pembelian</h2>
                            <p className="text-sm text-slate-500">Stok produk bertambah dan harga modal (HPP) diperbarui otomatis.</p>
                        </div>
                        <button type="button" onClick={close} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Tutup">
                            <Icon name="x" className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Supplier" error={errors.supplier_id}>
                                <div className="mt-1 flex gap-2">
                                    <Select value={data.supplier_id} onChange={(e) => set('supplier_id', e.target.value)} className="block w-full py-2.5">
                                        <option value="">Tanpa supplier</option>
                                        {suppliers
                                            .filter((s) => s.selectable || s.value === data.supplier_id)
                                            .map((s) => (
                                                <option key={s.value} value={s.value}>
                                                    {s.label}
                                                </option>
                                            ))}
                                    </Select>
                                    <button
                                        type="button"
                                        onClick={() => setNewSupplier(true)}
                                        className="shrink-0 rounded-lg px-3 text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50"
                                        title="Tambah supplier baru"
                                        aria-label="Tambah supplier baru"
                                    >
                                        <Icon name="plus" className="h-4 w-4" />
                                    </button>
                                </div>
                            </Field>
                            <Field label="Tanggal beli" error={errors.purchased_on}>
                                <div className="mt-1">
                                    <DatePicker value={data.purchased_on} onChange={(v) => set('purchased_on', v ?? today)} max={today} today={today} clearable={false} />
                                </div>
                            </Field>
                        </div>

                        {/* Produk */}
                        <div>
                            <p className="text-sm font-medium text-slate-700">Produk yang dibeli</p>
                            <div className="relative mt-1">
                                <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            if (matches[0]) addProduct(matches[0]);
                                        }
                                    }}
                                    placeholder="Cari & tambah produk… (Enter untuk memilih yang pertama)"
                                    className="w-full rounded-lg border-slate-300 py-2.5 pl-9 text-sm shadow-sm focus:border-amber-500 focus:ring-amber-500"
                                />
                                {query.trim() !== '' && (
                                    <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg bg-white py-1 shadow-lg ring-1 ring-slate-200">
                                        {matches.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">Tidak ada produk yang cocok.</li>}
                                        {matches.map((p) => (
                                            <li key={p.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => addProduct(p)}
                                                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-amber-50"
                                                >
                                                    <span className="font-medium text-slate-900">
                                                        {p.name}
                                                        {!p.is_active && <span className="ml-2 text-xs text-slate-400">(nonaktif)</span>}
                                                    </span>
                                                    <span className="text-xs text-slate-500">
                                                        stok {formatNumber(p.stock)} · modal {p.cost ? formatRupiah(p.cost) : '-'}
                                                    </span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                            {!query && data.items.length === 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {products
                                        .filter((p) => p.is_active)
                                        .slice(0, 8)
                                        .map((p) => (
                                            <button
                                                key={p.id}
                                                type="button"
                                                onClick={() => addProduct(p)}
                                                className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-amber-100"
                                            >
                                                + {p.name}
                                            </button>
                                        ))}
                                </div>
                            )}
                            {errors.items && <p className="mt-1.5 text-sm text-red-600">{errors.items}</p>}

                            {data.items.length > 0 && (
                                <div className="mt-3 overflow-hidden rounded-lg ring-1 ring-slate-200">
                                    <div className="hidden grid-cols-12 gap-3 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:grid">
                                        <span className="col-span-4">Produk</span>
                                        <span className="col-span-2">Jumlah</span>
                                        <span className="col-span-3">Harga beli / unit</span>
                                        <span className="col-span-3 text-right">Subtotal</span>
                                    </div>
                                    <ul className="divide-y divide-slate-100">
                                        {data.items.map((item, i) => {
                                            const p = byId[item.product_id];
                                            const err = (k) => errors[`items.${i}.${k}`];
                                            return (
                                                <li key={item.product_id} className="grid grid-cols-12 items-start gap-3 px-3 py-3">
                                                    <div className="col-span-12 sm:col-span-4">
                                                        <p className="font-medium text-slate-900">{p?.name}</p>
                                                        <p className="text-xs text-slate-500">
                                                            Stok {formatNumber(p?.stock ?? 0)} → <b>{formatNumber((p?.stock ?? 0) + Number(item.quantity || 0))}</b>
                                                        </p>
                                                        {err('product_id') && <p className="text-xs text-red-600">{err('product_id')}</p>}
                                                    </div>
                                                    <div className="col-span-4 sm:col-span-2">
                                                        <Input
                                                            type="number"
                                                            min={1}
                                                            value={item.quantity}
                                                            onChange={(e) => setItem(i, 'quantity', e.target.value)}
                                                            className="mt-0"
                                                            aria-label="Jumlah"
                                                        />
                                                        {err('quantity') && <p className="mt-1 text-xs text-red-600">{err('quantity')}</p>}
                                                    </div>
                                                    <div className="col-span-8 sm:col-span-3">
                                                        <MoneyInput
                                                            value={item.unit_cost}
                                                            onChange={(v) => setItem(i, 'unit_cost', v)}
                                                            className="mt-0"
                                                            placeholder="0"
                                                            aria-label="Harga beli"
                                                        />
                                                        {err('unit_cost') && <p className="mt-1 text-xs text-red-600">{err('unit_cost')}</p>}
                                                    </div>
                                                    <div className="col-span-12 flex items-center justify-end gap-2 sm:col-span-3">
                                                        <span className="font-semibold tabular-nums text-slate-900">
                                                            {formatRupiah(Number(item.quantity || 0) * Number(item.unit_cost || 0))}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeItem(i)}
                                                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                                            aria-label={`Hapus ${p?.name}`}
                                                        >
                                                            <Icon name="trash" className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                    <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
                                        <span className="text-sm">Total pembelian · {data.items.length} produk</span>
                                        <span className="text-lg font-bold tabular-nums">{formatRupiah(total)}</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
                            <Field label="Jatuh tempo bayar" error={errors.due_on} hint="Opsional, untuk pembelian tempo / hutang">
                                <div className="mt-1">
                                    <DatePicker value={data.due_on} onChange={(v) => set('due_on', v)} min={data.purchased_on} today={today} placeholder="Tidak ada" />
                                </div>
                            </Field>
                            <Field label="Catatan" error={errors.notes}>
                                <Textarea
                                    rows={2}
                                    value={data.notes}
                                    onChange={(e) => set('notes', e.target.value)}
                                    maxLength={500}
                                    placeholder="Opsional, mis. nomor nota supplier"
                                />
                            </Field>
                        </div>

                        <p className="flex items-start gap-2 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800 ring-1 ring-sky-100">
                            <Icon name="wallet" className="mt-0.5 h-4 w-4 shrink-0" />
                            Pembayaran ke supplier dicatat terpisah setelah pembelian disimpan (bisa langsung lunas atau dicicil).
                        </p>

                        {failure && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">{failure}</p>}
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-3">
                        <span className="text-sm text-slate-500">
                            Total <b className="tabular-nums text-slate-900">{formatRupiah(total)}</b>
                        </span>
                        <div className="flex gap-3">
                            <Button variant="secondary" onClick={close} disabled={processing}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={processing || data.items.length === 0}>
                                {processing ? 'Menyimpan...' : 'Simpan pembelian'}
                            </Button>
                        </div>
                    </div>
                </form>
            </Modal>

            <FormModal
                show={newSupplier}
                item={null}
                resource="suppliers"
                singular="Supplier"
                defaults={supplierForm.defaults}
                fields={supplierForm.fields}
                reloadTable={false}
                addAnother={false}
                onClose={() => setNewSupplier(false)}
                onSaved={(s) => {
                    const option = { value: String(s.id), label: s.name, selectable: s.is_active };
                    setSuppliers((list) => [...list, option].sort((a, b) => a.label.localeCompare(b.label)));
                    set('supplier_id', option.value);
                }}
            />
        </>
    );
}
