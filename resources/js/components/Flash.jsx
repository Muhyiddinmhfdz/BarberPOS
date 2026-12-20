import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import Icon from './Icon';

/** Pesan sukses dari ->with('status', ...) di controller. Hilang otomatis setelah 5 detik. */
export default function Flash() {
    const { flash } = usePage().props;
    const [visible, setVisible] = useState(Boolean(flash?.status));

    useEffect(() => {
        setVisible(Boolean(flash?.status));
        if (!flash?.status) return;
        const t = setTimeout(() => setVisible(false), 5000);
        return () => clearTimeout(t);
    }, [flash]);

    if (!visible) return null;

    return (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <Icon name="check" className="mt-0.5 h-4 w-4" />
            <p className="flex-1">{flash.status}</p>
            <button type="button" onClick={() => setVisible(false)} className="text-emerald-600 hover:text-emerald-800" aria-label="Tutup">
                <Icon name="x" className="h-4 w-4" />
            </button>
        </div>
    );
}
