import { createStore } from '../../lib/store';
import { removeLocalCustomer } from './customers';
import { promisify, transact } from './db';

/** Antrean transaksi offline di perangkat ini (semua outlet & kasir). */
const KEEP_SYNCED = 7 * 24 * 60 * 60 * 1000;
const DEVICE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // tanpa 0/O dan 1/I yang mirip

const entries = createStore([]);
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('barberpos-queue');
if (channel) channel.onmessage = () => refresh();

async function refresh() {
    try {
        const all = await transact(['queue'], 'readonly', (queue) => promisify(queue.getAll()));
        entries.set(all.sort((a, b) => a.sold_at.localeCompare(b.sold_at)));
    } catch (e) {
        console.warn('Antrean offline tidak bisa dibaca.', e);
    }
    return entries.get();
}

async function changed() {
    channel?.postMessage('changed');
    return refresh();
}

export const loadQueue = refresh;
/** Semua transaksi offline di perangkat ini, urut waktu. */
export const useQueue = entries.use;

export const isUnsent = (entry) => entry.status !== 'synced';

function deviceCode() {
    return Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => DEVICE_ALPHABET[b % DEVICE_ALPHABET.length]).join('');
}

/**
 * Simpan satu transaksi. Nomor struk (KRA001-20261228-K7QX-0001) dibuat dalam transaksi database
 * yang sama, jadi dua tab tidak bisa mendapat nomor yang sama.
 *
 * @param build (number) => entry
 */
export async function enqueue({ outletCode, day, uuid }, build) {
    const entry = await transact(['kv', 'queue'], 'readwrite', async (kv, queue) => {
        const existing = await promisify(queue.get(uuid));
        if (existing) return existing;

        let device = await promisify(kv.get('device'));
        if (!device) {
            device = deviceCode();
            kv.put(device, 'device');
        }
        const prefix = `${outletCode}-${day}-${device}`;
        const last = await promisify(kv.get('sequence'));
        const sequence = last?.prefix === prefix ? last.value + 1 : 1;
        kv.put({ prefix, value: sequence }, 'sequence');

        const created = build(`${prefix}-${String(sequence).padStart(4, '0')}`);
        queue.put(created);
        return created;
    });

    // Minta browser tidak membuang data ini saat memori penuh.
    navigator.storage?.persist?.().catch(() => {});
    await changed();
    return entry;
}

export async function updateEntry(uuid, changes) {
    await transact(['queue'], 'readwrite', async (queue) => {
        const entry = await promisify(queue.get(uuid));
        if (entry) queue.put({ ...entry, ...changes });
    });
    await changed();
}

export async function markSynced(entry, receipt) {
    await updateEntry(entry.uuid, { status: 'synced', error: null, receipt, synced_at: Date.now() });
    const customer = entry.payload.new_customer;
    if (customer) await removeLocalCustomer(customer.uuid);
}

export async function removeEntry(uuid) {
    await transact(['queue'], 'readwrite', (queue) => promisify(queue.delete(uuid)));
    await changed();
}

/** Transaksi yang sudah terkirim disimpan seminggu untuk cetak ulang, lalu dibuang. */
export async function pruneSynced() {
    const old = (await refresh()).filter((e) => e.status === 'synced' && Date.now() - e.synced_at > KEEP_SYNCED);
    for (const entry of old) await removeEntry(entry.uuid);
}
