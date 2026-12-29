import { useEffect, useRef, useState } from 'react';
import Icon from '../../../components/Icon';
import FormModal from '../../../components/datatable/FormModal';
import { isOnline, markOffline } from '../../../lib/connection';
import { http } from '../../../lib/http';
import { createLocalCustomer, searchCustomers } from '../../offline/customers';
import { isUnreachable } from '../../offline/sync';
import customerForm from '../../customers/customerForm';

/** Isian awal form dari kata yang sedang dicari: angka -> nomor HP, selain itu -> nama. */
function prefill(query) {
    const q = query.trim();
    return /^[+\d\s-]{3,}$/.test(q) ? { phone: q } : { name: q };
}

/** Jalankan ke server; kalau tidak terjangkau, pakai data di perangkat. */
async function onlineOr(request, local) {
    if (isOnline()) {
        try {
            return await request();
        } catch (e) {
            if (!isUnreachable(e)) throw e;
            markOffline();
        }
    }
    return local();
}

const saveCustomer = (payload) =>
    onlineOr(
        () => http.post(route('customers.store'), payload),
        async () => ({ message: `${payload.name} disimpan di perangkat, dikirim bersama transaksinya.`, data: await createLocalCustomer(payload) }),
    );

/**
 * Pilih pelanggan (opsional) dengan mencari nama / nomor HP di server (atau di perangkat saat offline).
 * canCreate: tampilkan tombol tambah pelanggan baru (modal, simpan lewat customers.store).
 */
export default function CustomerPicker({ url, customer, onChange, disabled, canCreate = false }) {
    const [open, setOpen] = useState(false);
    const [creating, setCreating] = useState(false);
    const [draft, setDraft] = useState({});
    const [query, setQuery] = useState('');
    const [state, setState] = useState({
        loading: false,
        results: [],
        error: null,
    });
    const box = useRef(null);

    useEffect(() => {
        if (!open) return;
        const id = setTimeout(async () => {
            setState((s) => ({ ...s, loading: true, error: null }));
            try {
                const data = await onlineOr(
                    async () => (await http.get(`${url}?search=${encodeURIComponent(query.trim())}`)).data,
                    () => searchCustomers(query),
                );
                setState({ loading: false, results: data, error: null });
            } catch (e) {
                setState({ loading: false, results: [], error: e.message });
            }
        }, 250);
        return () => clearTimeout(id);
    }, [open, query, url]);

    useEffect(() => {
        if (!open) return;
        const close = (e) => !box.current?.contains(e.target) && setOpen(false);
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);

    if (customer) {
        return (
            <div className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
                <Icon name="user" className="h-4 w-4 text-slate-500" />
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">
                        {customer.name} {customer.is_member && <Icon name="star" className="inline h-3.5 w-3.5 text-amber-500" />}
                    </p>
                    {customer.phone && <p className="text-xs tabular-nums text-slate-500">{customer.phone}</p>}
                </div>
                <button
                    type="button"
                    onClick={() => onChange(null)}
                    disabled={disabled}
                    className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                    aria-label="Hapus pelanggan"
                >
                    <Icon name="x" className="h-4 w-4" />
                </button>
            </div>
        );
    }

    const startCreate = () => {
        setDraft(prefill(query));
        setOpen(false);
        setCreating(true);
    };

    const modal = canCreate && (
        <FormModal
            show={creating}
            item={null}
            resource="customers"
            singular="Pelanggan"
            defaults={(c) => ({ ...customerForm.defaults(c), ...draft })}
            fields={customerForm.fields}
            reloadTable={false}
            addAnother={false}
            submitWith={saveCustomer}
            onClose={() => setCreating(false)}
            onSaved={(c) => {
                if (c)
                    onChange(c.id ? { id: c.id, name: c.name, phone: c.phone, is_member: c.is_member } : c);
                setQuery('');
            }}
        />
    );

    return (
        <div ref={box} className="relative">
            {modal}
            <div className="relative flex gap-2">
                <div className="relative flex-1">
                    <Icon name="user" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={query}
                        disabled={disabled}
                        onFocus={() => setOpen(true)}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setOpen(true);
                        }}
                        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
                        placeholder="Pelanggan (opsional) — cari nama / HP"
                        className="w-full rounded-lg border-slate-200 pl-9 text-sm focus:border-amber-500 focus:ring-amber-500"
                    />
                </div>
                {canCreate && (
                    <button
                        type="button"
                        onClick={startCreate}
                        disabled={disabled}
                        className="flex shrink-0 items-center justify-center rounded-lg border border-slate-200 px-3 text-slate-500 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-700"
                        title="Tambah pelanggan baru"
                        aria-label="Tambah pelanggan baru"
                    >
                        <Icon name="plus" className="h-4 w-4" />
                    </button>
                )}
            </div>
            {open && (
                <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg bg-white py-1 shadow-lg ring-1 ring-slate-200">
                    {state.loading && <p className="px-3 py-2 text-sm text-slate-400">Mencari…</p>}
                    {state.error && <p className="px-3 py-2 text-sm text-red-600">{state.error}</p>}
                    {!state.loading && !state.error && state.results.length === 0 && (
                        <p className="px-3 py-2 text-sm text-slate-500">{query ? 'Pelanggan tidak ditemukan.' : 'Belum ada data pelanggan.'}</p>
                    )}
                    {state.results.map((c) => (
                        <button
                            key={c.id ?? c.uuid}
                            type="button"
                            onClick={() => {
                                onChange(c);
                                setQuery('');
                                setOpen(false);
                            }}
                            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-amber-50"
                        >
                            <span className="truncate font-medium text-slate-900">
                                {c.name} {c.is_member && <Icon name="star" className="inline h-3.5 w-3.5 text-amber-500" />}
                            </span>
                            <span className="shrink-0 text-xs tabular-nums text-slate-500">{c.phone}</span>
                        </button>
                    ))}
                    {canCreate && !state.loading && (
                        <button
                            type="button"
                            onClick={startCreate}
                            className="flex w-full items-center gap-2 border-t border-slate-100 px-3 py-2 text-left text-sm font-medium text-amber-700 hover:bg-amber-50"
                        >
                            <Icon name="plus" className="h-4 w-4" />
                            <span className="truncate">{query.trim() ? `Tambah pelanggan "${query.trim()}"` : 'Tambah pelanggan baru'}</span>
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
