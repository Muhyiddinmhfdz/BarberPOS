import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import Icon from './Icon';

/**
 * Pesan dari controller: ->with('status', ...) (hijau, hilang setelah 5 detik)
 * atau ->with('error', ...) dari try/catch (merah, tetap tampil sampai ditutup).
 */
export default function Flash() {
    const { flash } = usePage().props;
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        setVisible(true);
        if (!flash?.status || flash?.error) return;
        const t = setTimeout(() => setVisible(false), 5000);
        return () => clearTimeout(t);
    }, [flash]);

    const message = flash?.error ?? flash?.status;
    if (!visible || !message) return null;

    const error = Boolean(flash?.error);

    return (
        <div
            role={error ? 'alert' : 'status'}
            className={`mb-6 flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${error ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}
        >
            <Icon name={error ? 'alert' : 'check'} className="mt-0.5 h-4 w-4" />
            <p className="flex-1">{message}</p>
            <button type="button" onClick={() => setVisible(false)} className="opacity-70 hover:opacity-100" aria-label="Tutup">
                <Icon name="x" className="h-4 w-4" />
            </button>
        </div>
    );
}
