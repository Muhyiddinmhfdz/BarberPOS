import { router } from '@inertiajs/react';
import { isUnsent, useQueue } from './queue';

/** Logout, dengan peringatan kalau masih ada transaksi offline yang belum terkirim. */
export function useLogout() {
    const unsent = useQueue().filter(isUnsent).length;

    return () => {
        if (unsent && !window.confirm(`${unsent} transaksi offline belum terkirim. Transaksi tetap tersimpan di perangkat ini dan dikirim setelah ada yang login lagi. Tetap logout?`)) return;
        router.post(route('logout')); // data POS di perangkat dihapus oleh halaman login
    };
}
