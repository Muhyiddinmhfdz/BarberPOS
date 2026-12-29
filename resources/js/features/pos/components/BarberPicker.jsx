import { useEffect, useRef, useState } from 'react';
import Icon from '../../../components/Icon';
import Modal from '../../../components/Modal';
import { cx } from '../../../components/ui';

const COLORS = ['bg-amber-100 text-amber-800', 'bg-sky-100 text-sky-800', 'bg-emerald-100 text-emerald-800', 'bg-rose-100 text-rose-800', 'bg-violet-100 text-violet-800', 'bg-teal-100 text-teal-800'];

const initials = (name) =>
    name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('');

function Avatar({ barber, className }) {
    return (
        <span className={cx('flex shrink-0 items-center justify-center rounded-full font-bold', COLORS[barber.id % COLORS.length], className)}>
            {initials(barber.name)}
        </span>
    );
}

/** Kapster (opsional) untuk semua layanan di keranjang, dipilih lewat modal. */
export default function BarberPicker({ barbers, value, onChange, error }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const search = useRef(null);
    const selected = barbers.find((b) => b.id === value);
    const many = barbers.length > 8;

    useEffect(() => {
        if (!open) return;
        setQuery('');
        if (many) setTimeout(() => search.current?.focus(), 50);
    }, [open, many]);

    const q = query.trim().toLowerCase();
    const list = q ? barbers.filter((b) => b.name.toLowerCase().includes(q)) : barbers;

    const pick = (id) => {
        onChange(id);
        setOpen(false);
    };

    return (
        <div>
            {selected ? (
                <div className={cx('flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 ring-1', error ? 'ring-red-400' : 'ring-slate-200')}>
                    <Avatar barber={selected} className="h-8 w-8 text-xs" />
                    <button type="button" onClick={() => setOpen(true)} className="min-w-0 flex-1 text-left">
                        <p className="text-xs text-slate-500">Kapster</p>
                        <p className="truncate text-sm font-semibold text-slate-900">{selected.name}</p>
                    </button>
                    <button type="button" onClick={() => setOpen(true)} className="rounded px-2 py-1 text-xs font-medium text-amber-700 hover:bg-amber-50">
                        Ganti
                    </button>
                    <button type="button" onClick={() => onChange('')} className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700" aria-label="Hapus kapster">
                        <Icon name="x" className="h-4 w-4" />
                    </button>
                </div>
            ) : (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    disabled={barbers.length === 0}
                    className={cx(
                        'flex w-full items-center gap-3 rounded-lg border border-dashed px-3 py-2 text-left text-sm text-slate-500 hover:border-amber-400 hover:bg-amber-50/50 disabled:cursor-not-allowed disabled:opacity-60',
                        error ? 'border-red-400' : 'border-slate-300',
                    )}
                >
                    <Icon name="scissors" className="h-4 w-4 text-slate-400" />
                    <span className="flex-1">{barbers.length ? 'Pilih kapster (opsional)' : 'Belum ada kapster aktif'}</span>
                    <Icon name="plus" className="h-4 w-4 text-slate-400" />
                </button>
            )}
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}

            <Modal show={open} onClose={() => setOpen(false)} maxWidth="max-w-lg">
                <div className="flex max-h-[85dvh] flex-col">
                    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                        <div>
                            <h3 className="text-lg font-semibold text-slate-900">Pilih kapster</h3>
                            <p className="text-xs text-slate-500">Berlaku untuk semua layanan di keranjang.</p>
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
                                onKeyDown={(e) => e.key === 'Enter' && list.length === 1 && pick(list[0].id)}
                                placeholder="Cari kapster..."
                                className="w-full rounded-lg border-slate-200 text-sm focus:border-amber-500 focus:ring-amber-500"
                            />
                        </div>
                    )}

                    <div className="min-h-0 flex-1 overflow-y-auto p-5">
                        {list.length === 0 ? (
                            <p className="py-8 text-center text-sm text-slate-400">Kapster tidak ditemukan.</p>
                        ) : (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                {list.map((b) => {
                                    const active = b.id === value;
                                    return (
                                        <button
                                            key={b.id}
                                            type="button"
                                            onClick={() => pick(b.id)}
                                            className={cx(
                                                'relative flex flex-col items-center gap-2 rounded-xl p-4 text-center ring-1 transition',
                                                active ? 'bg-amber-50 ring-2 ring-amber-400' : 'ring-slate-200 hover:bg-slate-50 hover:ring-amber-300',
                                            )}
                                        >
                                            {active && <Icon name="check" className="absolute right-2 top-2 h-4 w-4 text-amber-600" />}
                                            <Avatar barber={b} className="h-12 w-12 text-base" />
                                            <span className="line-clamp-2 text-sm font-medium text-slate-900">{b.name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="flex justify-between gap-2 border-t border-slate-100 px-5 py-3">
                        <button type="button" onClick={() => pick('')} disabled={!value} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40">
                            Tanpa kapster
                        </button>
                        <button type="button" onClick={() => setOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200">
                            Batal
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
