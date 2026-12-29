import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '../../../components/Toast';
import { markOffline } from '../../../lib/connection';
import { setPageOutlet } from '../../../lib/pageOutlet';
import { fetchBootstrap, savedBootstrap } from '../../offline/session';
import { isUnreachable } from '../../offline/sync';

/**
 * Data awal POS (user, outlet aktif, katalog) dari Laravel.
 * Kalau server tidak terjangkau, dipakai data terakhir yang tersimpan di perangkat.
 * refresh(): perbarui diam-diam (stok, harga, status kas) tanpa mengunduh ulang pelanggan.
 */
export function useBootstrap(url, customersUrl) {
    const [state, setState] = useState({ status: 'loading', data: null, error: null });

    const outletId = useRef(null); // outlet yang sedang tampil

    const load = useCallback(async ({ silent } = {}) => {
        setState((s) => ({ ...s, status: 'loading', error: null }));

        try {
            // Tanpa koneksi jangan menunggu batas waktu request: langsung pakai data tersimpan.
            const saved = navigator.onLine ? null : await savedBootstrap();
            const data = saved ?? (await fetchBootstrap(url, silent ? null : customersUrl));
            // Outlet diganti dari tab lain: jangan mengganti outlet diam-diam di tengah kerja kasir.
            if (silent && outletId.current && outletId.current !== data.outlet.id) return setState((s) => ({ ...s, status: 'ready' }));
            outletId.current = data.outlet.id;
            setPageOutlet(data.outlet.id);
            setState({ status: 'ready', data, error: null });
        } catch (error) {
            const saved = isUnreachable(error) ? await savedBootstrap() : null;
            if (saved) markOffline();
            if (saved && !outletId.current) {
                outletId.current = saved.outlet.id;
                setPageOutlet(saved.outlet.id);
            }
            // Gagal memuat ulang padahal data lama ada: tetap pakai data lama.
            setState((s) => (s.data || saved ? { status: 'ready', data: s.data ?? saved, error: null } : { status: 'error', data: null, error }));
            if (!saved && !silent) toast.error(error.message);
        }
    }, [url, customersUrl]);

    useEffect(() => {
        load();
    }, [load]);

    const refresh = useCallback(() => load({ silent: true }), [load]);

    return { ...state, reload: load, refresh };
}
