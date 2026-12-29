import { isOnline, markOffline } from '../../lib/connection';
import { http } from '../../lib/http';
import { createStore } from '../../lib/store';
import { isOpeningUnsent, loadCashOpening, updateCashOpening } from './cashOpening';
import { loadQueue, markSynced, pruneSynced, updateEntry } from './queue';

const syncing = createStore(false);
export const useSyncing = syncing.use;

/** Server tidak terjangkau (bukan menolak): aman disimpan offline dan dikirim ulang dengan uuid yang sama. */
export const isUnreachable = (e) => [0, 502, 503, 504].includes(e?.status);

/**
 * POST transaksi / buka kas. Token CSRF bisa kedaluwarsa setelah lama offline: ambil yang baru lalu coba sekali lagi.
 */
export const postSale = (urls, payload, options) => post(urls, urls.transactions, payload, options);

export const postCashOpening = (urls, payload, options) => post(urls, urls.cash, payload, options);

async function post(urls, url, payload, options) {
    try {
        return await http.post(url, payload, options);
    } catch (e) {
        if (e.status !== 419) throw e;
        await http.get(urls.bootstrap); // memperbarui cookie; 401 jika memang harus login ulang
        return http.post(url, payload, options);
    }
}

/**
 * Kirim transaksi offline milik outlet aktif, dari yang paling lama.
 * Aman dipanggil berkali-kali: satu tab saja yang berjalan, dan server mengenali uuid yang sama.
 *
 * @returns {{cash: string|null, sent: number, failed: number, stopped: null|'offline'|'login'|'outlet'|'busy'}}
 */
export async function syncQueue({ outletId, urls, includeFailed = false }) {
    if (syncing.get()) return { cash: null, sent: 0, failed: 0, stopped: 'busy' };
    const run = () => send({ outletId, urls, includeFailed });

    syncing.set(true);
    try {
        if (!navigator.locks) return await run();
        return await navigator.locks.request('barberpos-sync', { ifAvailable: true }, (lock) => (lock ? run() : { cash: null, sent: 0, failed: 0, stopped: 'busy' }));
    } finally {
        syncing.set(false);
    }
}

/** Alasan pengiriman harus berhenti dulu (bukan salah datanya), atau null jika data ini yang ditolak. */
function stopReason(e) {
    if (isUnreachable(e)) {
        markOffline();
        return 'offline';
    }
    if (e.status === 401 || e.status === 419) return 'login';
    // Outlet aktif di server sudah berganti (mis. dari tab lain).
    if (e.status === 409 || e.errors?.['offline.outlet_id']) return 'outlet';
    return e.status === 429 ? 'busy' : null;
}

async function sendCashOpening({ outletId, urls, includeFailed }) {
    const entry = await loadCashOpening(outletId);
    if (!isOpeningUnsent(entry) || (entry.error && !includeFailed)) return { message: null };
    if (!isOnline()) return { stopped: 'offline' };

    const { uuid, opened_at, cashier_id, outlet_id, opening_cash, notes } = entry;
    try {
        const res = await post(urls, urls.cash, { opening_cash, notes, offline: { uuid, opened_at, cashier_id, outlet_id } });
        await updateCashOpening(entry, { sent: true, error: null });
        return { message: res.message };
    } catch (e) {
        // 5xx mungkin sementara: transaksi menunggu kasnya.
        const stopped = stopReason(e) ?? (e.status >= 500 ? 'busy' : null);
        if (stopped) return { stopped };
        // Ditolak: jangan menahan transaksi penjualan yang sudah terjadi.
        await updateCashOpening(entry, { error: Object.values(e.errors ?? {})[0] ?? e.message });
        return { message: null };
    }
}

async function send({ outletId, urls, includeFailed }) {
    const result = { cash: null, sent: 0, failed: 0, stopped: null };

    // Kas dulu, supaya transaksi tunai sesudahnya masuk ke sesi kas yang benar.
    const cash = await sendCashOpening({ outletId, urls, includeFailed });
    if (cash.stopped) return { ...result, stopped: cash.stopped };
    result.cash = cash.message;

    const waiting = (await loadQueue()).filter((e) => e.outlet.id === outletId && (e.status === 'pending' || (includeFailed && e.status === 'failed')));

    for (const entry of waiting) {
        if (!isOnline()) return { ...result, stopped: 'offline' };
        try {
            const { data } = await postSale(urls, entry.payload);
            await markSynced(entry, data);
            result.sent += 1;
        } catch (e) {
            const stopped = stopReason(e);
            if (stopped) return { ...result, stopped };

            // Ditolak server: tandai agar kasir melihat alasannya, lanjut ke transaksi berikutnya.
            // Error 5xx mungkin sementara, jadi tetap dicoba lagi otomatis.
            const rejected = e.status < 500;
            await updateEntry(entry.uuid, {
                status: rejected ? 'failed' : 'pending',
                error: Object.values(e.errors ?? {})[0] ?? e.message,
            });
            if (rejected) result.failed += 1;
        }
    }

    await pruneSynced();
    return result;
}
