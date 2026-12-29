import { useEffect, useRef, useState } from 'react';
import Icon from '../../../components/Icon';
import Modal from '../../../components/Modal';
import { cx } from '../../../components/ui';
import { formatRupiah } from '../../../lib/format';
import { discountAmount } from '../lib/cart';

const nameOf = (d) => (d.name.includes(d.label) ? d.name : `${d.name} (${d.label})`);

/**
 * Pilih diskon dari master lewat modal (dipakai di modal Bayar).
 * base = harga yang dipotong, untuk menampilkan besar potongan tiap pilihan.
 */
export default function DiscountPicker({ title, subtitle, options, value, base, onChange, disabled, error, placeholder }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const search = useRef(null);
    const selected = options.find((d) => d.id === value);
    const many = options.length > 8;

    useEffect(() => {
        if (!open) return;
        setQuery('');
        if (many) setTimeout(() => search.current?.focus(), 50);
    }, [open, many]);

    const q = query.trim().toLowerCase();
    const list = q ? options.filter((d) => d.name.toLowerCase().includes(q)) : options;
    const cut = (d) => discountAmount(d.type, d.value, base);

    const pick = (id) => {
        onChange(id);
        setOpen(false);
    };

    return (
        <>
            {selected ? (
                <span
                    className={cx(
                        'inline-flex max-w-full items-center gap-1 rounded-full py-0.5 pl-2.5 pr-1 text-xs font-medium ring-1 ring-inset',
                        error ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-emerald-50 text-emerald-800 ring-emerald-200',
                    )}
                >
                    <button type="button" onClick={() => setOpen(true)} disabled={disabled} className="inline-flex min-w-0 items-center gap-1 hover:underline" title="Ganti diskon">
                        <Icon name="percent" className="h-3 w-3 shrink-0" />
                        <span className="truncate">{selected.name}</span>
                    </button>
                    <button type="button" onClick={() => onChange('')} disabled={disabled} className="rounded-full p-0.5 hover:bg-emerald-100" aria-label="Hapus diskon">
                        <Icon name="x" className="h-3 w-3" />
                    </button>
                </span>
            ) : (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    disabled={disabled || options.length === 0}
                    className={cx(
                        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 -ml-1.5 text-xs font-medium transition disabled:opacity-50',
                        error ? 'text-red-600' : 'text-amber-700 hover:bg-amber-50',
                    )}
                >
                    <Icon name="plus" className="h-3 w-3" /> {placeholder}
                </button>
            )}

            <Modal show={open} onClose={() => setOpen(false)} maxWidth="max-w-lg">
                <div className="flex max-h-[85dvh] flex-col">
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                        <div className="min-w-0">
                            <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
                            {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
                        </div>
                        <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                            <Icon name="x" className="h-5 w-5" />
                        </button>
                    </div>

                    {many && (
                        <div className="border-b border-slate-100 px-5 py-3">
                            <input
                                ref={search}
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        if (list.length === 1) pick(list[0].id);
                                    }
                                }}
                                placeholder="Cari diskon..."
                                className="w-full rounded-lg border-slate-200 text-sm focus:border-amber-500 focus:ring-amber-500"
                            />
                        </div>
                    )}

                    <div className="min-h-0 flex-1 overflow-y-auto p-5">
                        {list.length === 0 ? (
                            <p className="py-8 text-center text-sm text-slate-400">{options.length ? 'Diskon tidak ditemukan.' : 'Belum ada diskon aktif.'}</p>
                        ) : (
                            <div className="grid gap-2 sm:grid-cols-2">
                                {list.map((d) => {
                                    const active = d.id === value;
                                    return (
                                        <button
                                            key={d.id}
                                            type="button"
                                            onClick={() => pick(d.id)}
                                            className={cx(
                                                'relative flex items-center gap-3 rounded-xl p-3 text-left ring-1 transition',
                                                active ? 'bg-amber-50 ring-2 ring-amber-400' : 'ring-slate-200 hover:bg-slate-50 hover:ring-amber-300',
                                            )}
                                        >
                                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                                                <Icon name="percent" className="h-5 w-5" />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-sm font-semibold text-slate-900">{d.name}</span>
                                                <span className="block text-xs tabular-nums text-slate-500">
                                                    {d.label} · <span className="font-semibold text-emerald-700">-{formatRupiah(cut(d))}</span>
                                                </span>
                                            </span>
                                            {active && <Icon name="check" className="h-4 w-4 shrink-0 text-amber-600" />}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="flex justify-between gap-2 border-t border-slate-100 px-5 py-3">
                        <button
                            type="button"
                            onClick={() => pick('')}
                            disabled={!value}
                            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                            Tanpa diskon
                        </button>
                        <button type="button" onClick={() => setOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200">
                            Batal
                        </button>
                    </div>
                </div>
            </Modal>
        </>
    );
}
