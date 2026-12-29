import { useCallback, useEffect } from 'react';
import { toast } from '../../components/Toast';
import { useOnline, watchConnection } from '../../lib/connection';
import { isOpeningUnsent, loadCashOpening, useCashOpening } from './cashOpening';
import { isUnsent, loadQueue, useQueue } from './queue';
import { syncQueue, useSyncing } from './sync';

const STOPPED = {
    offline: 'Server belum terjangkau. Transaksi tetap tersimpan dan dikirim otomatis nanti.',
    login: 'Sesi login berakhir. Login ulang untuk mengirim transaksi yang tersimpan.',
    outlet: 'Outlet aktif sudah berganti. Muat ulang halaman lalu coba lagi.',
};

/**
 * Pantau koneksi dan kirim transaksi offline otomatis begitu server terjangkau.
 * onSent dipanggil jika ada yang terkirim (mis. untuk memuat ulang stok).
 */
export function useAutoSync({ outletId, urls, enabled = true, onSent }) {
    const online = useOnline();
    const syncing = useSyncing();
    const queue = useQueue();
    const mine = queue.filter((e) => e.outlet.id === outletId);
    const pending = mine.filter((e) => e.status === 'pending').length;
    const failed = mine.filter((e) => e.status === 'failed').length;
    const opening = useCashOpening();
    const openingUnsent = isOpeningUnsent(opening) && opening.outlet_id === outletId;
    const waiting = pending > 0 || (openingUnsent && !opening.error);
    const elsewhere = queue.filter((e) => e.outlet.id !== outletId && isUnsent(e));

    useEffect(() => {
        if (!enabled) return;
        loadQueue();
        return watchConnection();
    }, [enabled]);

    useEffect(() => {
        if (enabled) loadCashOpening(outletId);
    }, [enabled, outletId]);

    const sync = useCallback(
        async ({ manual = false } = {}) => {
            const result = await syncQueue({ outletId, urls, includeFailed: manual });
            if (result.cash) toast.success(result.cash);
            if (result.sent) toast.success(`${result.sent} transaksi offline terkirim ke server.`);
            if (result.cash || result.sent) onSent?.();
            if (result.failed) toast.error(`${result.failed} transaksi ditolak server. Buka Transaksi offline di POS untuk melihat alasannya.`);
            if (STOPPED[result.stopped] && (manual || result.stopped === 'login')) toast.error(STOPPED[result.stopped]);
            return result;
        },
        [outletId, urls.transactions, urls.bootstrap, urls.cash, onSent], // eslint-disable-line react-hooks/exhaustive-deps
    );

    useEffect(() => {
        if (!enabled || !online || !waiting) return;
        sync().catch((e) => console.warn('Sync gagal.', e));
        // Cadangan untuk error server sementara (5xx).
        const id = setInterval(() => sync().catch(() => {}), 60000);
        return () => clearInterval(id);
    }, [enabled, online, waiting, sync]); // eslint-disable-line react-hooks/exhaustive-deps

    return { online, syncing, entries: mine, pending, failed, unsent: pending + failed, elsewhere, opening: opening?.outlet_id === outletId ? opening : null, openingUnsent, sync };
}
