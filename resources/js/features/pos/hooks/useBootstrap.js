import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

/**
 * Ambil data awal POS (user, outlet aktif, role, hak akses) dari Laravel.
 * Nantinya data ini juga disimpan ke IndexedDB agar POS tetap jalan saat offline.
 */
export function useBootstrap(url) {
    const [state, setState] = useState({ status: 'loading', data: null, error: null });

    const load = useCallback(async () => {
        setState((s) => ({ ...s, status: 'loading', error: null }));

        try {
            const data = await api(url);
            setState({ status: 'ready', data, error: null });
        } catch (error) {
            setState({ status: 'error', data: null, error });
        }
    }, [url]);

    useEffect(() => {
        load();
    }, [load]);

    return { ...state, reload: load };
}
