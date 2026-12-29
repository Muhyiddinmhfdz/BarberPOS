import { useEffect, useState } from 'react';
import Icon from './Icon';
import { cx } from './ui';

/*
 * Notifikasi kecil di pojok layar untuk hasil aksi JavaScript (simpan, hapus, dll).
 * Pakai dari mana saja: toast.success('Tersimpan'), toast.error('Gagal ...').
 */
let listeners = [];
let nextId = 1;

function push(type, message) {
    const item = { id: nextId++, type, message };
    listeners.forEach((l) => l(item));
}

export const toast = {
    success: (message) => push('success', message),
    error: (message) => push('error', message),
};

export function Toaster() {
    const [items, setItems] = useState([]);

    useEffect(() => {
        const listener = (item) => {
            setItems((list) => [...list.slice(-3), item]);
            setTimeout(() => setItems((list) => list.filter((i) => i.id !== item.id)), item.type === 'error' ? 7000 : 4000);
        };
        listeners.push(listener);
        return () => (listeners = listeners.filter((l) => l !== listener));
    }, []);

    return (
        <div className="pointer-events-none fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-4 sm:left-auto sm:right-4 sm:top-[calc(1rem+env(safe-area-inset-top))] sm:items-end sm:px-0">
            {items.map((t) => (
                <div
                    key={t.id}
                    role={t.type === 'error' ? 'alert' : 'status'}
                    className={cx(
                        'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-lg ring-1',
                        t.type === 'error' ? 'bg-red-50 text-red-800 ring-red-200' : 'bg-slate-900 text-white ring-slate-800',
                    )}
                >
                    <Icon name={t.type === 'error' ? 'alert' : 'check'} className={cx('mt-0.5 h-4 w-4', t.type === 'error' ? 'text-red-600' : 'text-emerald-400')} />
                    <p className="flex-1">{t.message}</p>
                    <button type="button" onClick={() => setItems((list) => list.filter((i) => i.id !== t.id))} className="opacity-60 hover:opacity-100" aria-label="Tutup">
                        <Icon name="x" className="h-4 w-4" />
                    </button>
                </div>
            ))}
        </div>
    );
}
