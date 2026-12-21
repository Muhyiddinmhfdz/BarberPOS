import { useEffect, useRef, useState } from 'react';
import Icon from '../../../components/Icon';
import { http } from '../../../lib/http';

/** Pilih pelanggan (opsional) dengan mencari nama / nomor HP di server. */
export default function CustomerPicker({ url, customer, onChange, disabled }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [state, setState] = useState({ loading: false, results: [], error: null });
    const box = useRef(null);

    useEffect(() => {
        if (!open) return;
        const id = setTimeout(async () => {
            setState((s) => ({ ...s, loading: true, error: null }));
            try {
                const { data } = await http.get(`${url}?search=${encodeURIComponent(query.trim())}`);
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
                <button type="button" onClick={() => onChange(null)} disabled={disabled} className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700" aria-label="Hapus pelanggan">
                    <Icon name="x" className="h-4 w-4" />
                </button>
            </div>
        );
    }

    return (
        <div ref={box} className="relative">
            <div className="relative">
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
            {open && (
                <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg bg-white py-1 shadow-lg ring-1 ring-slate-200">
                    {state.loading && <p className="px-3 py-2 text-sm text-slate-400">Mencari…</p>}
                    {state.error && <p className="px-3 py-2 text-sm text-red-600">{state.error}</p>}
                    {!state.loading && !state.error && state.results.length === 0 && (
                        <p className="px-3 py-2 text-sm text-slate-500">{query ? 'Pelanggan tidak ditemukan.' : 'Belum ada data pelanggan.'}</p>
                    )}
                    {state.results.map((c) => (
                        <button
                            key={c.id}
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
                </div>
            )}
        </div>
    );
}
