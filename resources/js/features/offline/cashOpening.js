import { createStore } from '../../lib/store';
import { newUuid } from '../pos/lib/cart';
import { kvDelete, kvGet, kvSet } from './db';

/**
 * Kas yang dibuka di perangkat tanpa koneksi (satu per outlet). Dikirim sebelum transaksi offline.
 * sent: sudah diterima server, disimpan sampai data awal POS yang baru (kas terbuka) diterima,
 * supaya POS tidak menganggap kas tertutup kalau koneksi putus lagi di antaranya.
 */
const key = (outletId) => `cash-opening.${outletId}`;
const opening = createStore(null);

export const useCashOpening = opening.use;
export const isOpeningUnsent = (entry) => Boolean(entry) && !entry.sent;

async function save(entry) {
    await kvSet(key(entry.outlet_id), entry);
    opening.set(entry);
    return entry;
}

export async function loadCashOpening(outletId) {
    try {
        opening.set((await kvGet(key(outletId))) ?? null);
    } catch (e) {
        console.warn('Data kas offline tidak bisa dibaca.', e);
    }
    return opening.get();
}

/** Buka kas di perangkat. data = data awal POS. */
export const openCashOffline = (data, { opening_cash, notes }) =>
    save({
        uuid: newUuid(),
        outlet_id: data.outlet.id,
        opening_cash,
        notes: notes || null,
        opened_at: new Date(Date.now() + (data.clock_offset ?? 0)).toISOString(),
        cashier_id: data.user.id,
        cashier: data.user.name,
        error: null,
        sent: false,
    });

export const updateCashOpening = (entry, changes) => save({ ...entry, ...changes });

export async function removeCashOpening(outletId) {
    await kvDelete(key(outletId));
    opening.set(null);
}

/** Status kas dari server sudah diterima: catatan yang sudah terkirim tidak diperlukan lagi. */
export async function forgetSentOpening(outletId) {
    const entry = await kvGet(key(outletId));
    if (entry?.sent) await removeCashOpening(outletId);
}
