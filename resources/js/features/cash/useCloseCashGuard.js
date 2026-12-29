import { usePage } from '@inertiajs/react';
import { useOnline } from '../../lib/connection';
import { isOpeningUnsent, useCashOpening } from '../offline/cashOpening';
import { useQueue } from '../offline/queue';

/**
 * Tutup kas wajib online dan transaksi offline di perangkat ini sudah terkirim, karena hitungannya
 * mencakup semua perangkat. Transaksi yang ditolak server hanya diperingatkan, supaya kas tidak terkunci selamanya.
 * Status koneksi & antrean dijaga OfflineAgent (AppLayout).
 *
 * @returns {{block: string|null, warning: string|null}}
 */
export function useCloseCashGuard() {
    const outletId = usePage().props.outlet?.id;
    const online = useOnline();
    const queue = useQueue().filter((e) => e.outlet.id === outletId);
    const opening = useCashOpening();
    const pending = queue.filter((e) => e.status === 'pending').length;
    const failed = queue.filter((e) => e.status === 'failed').length;
    const openingWaiting = isOpeningUnsent(opening) && opening.outlet_id === outletId && !opening.error;

    let block = null;
    if (!online) block = 'Sedang offline. Tutup kas wajib online karena hitungannya mencakup semua perangkat.';
    else if (pending > 0) block = `${pending} transaksi offline di perangkat ini masih dikirim. Tunggu sampai selesai, lalu tutup kas.`;
    else if (openingWaiting) block = 'Kas yang dibuka offline masih dikirim. Tunggu sampai selesai, lalu tutup kas.';

    return {
        block,
        warning: failed > 0 ? `${failed} transaksi offline ditolak server, jadi uangnya belum masuk hitungan ini. Periksa dulu di POS.` : null,
    };
}
