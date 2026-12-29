/**
 * Penyimpanan di perangkat (IndexedDB) untuk mode offline POS.
 *
 * kv        : data awal POS terakhir, kode perangkat, urutan nomor struk
 * customers : daftar pelanggan ringkas untuk pencarian offline
 * queue     : transaksi offline (pending | failed | synced)
 */
const NAME = 'barberpos';
const VERSION = 1;

let opening = null;

function open() {
    opening ??= new Promise((resolve, reject) => {
        const request = indexedDB.open(NAME, VERSION);
        request.onupgradeneeded = () => {
            const db = request.result;
            db.createObjectStore('kv');
            db.createObjectStore('customers', { keyPath: 'key' });
            db.createObjectStore('queue', { keyPath: 'uuid' });
        };
        request.onsuccess = () => {
            const db = request.result;
            const reset = () => (opening = null);
            db.onclose = reset;
            db.onversionchange = () => {
                db.close();
                reset();
            };
            resolve(db);
        };
        request.onerror = () => reject(request.error);
    }).catch((e) => {
        opening = null;
        throw e;
    });
    return opening;
}

export const promisify = (request) =>
    new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

/**
 * Jalankan work(store...) dalam satu transaksi; selesai hanya setelah benar-benar tersimpan.
 * Di dalam work hanya boleh menunggu operasi IndexedDB.
 */
export async function transact(stores, mode, work) {
    const db = await open();
    const tx = db.transaction(stores, mode);
    const done = new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error ?? new Error('Penyimpanan perangkat dibatalkan.'));
        tx.onerror = () => reject(tx.error);
    });
    done.catch(() => {}); // error tetap dilempar di bawah
    try {
        const result = await work(...stores.map((name) => tx.objectStore(name)));
        await done;
        return result;
    } catch (e) {
        try {
            tx.abort();
        } catch {
            // transaksi sudah selesai / dibatalkan
        }
        throw e;
    }
}

export const kvGet = (key) => transact(['kv'], 'readonly', (kv) => promisify(kv.get(key)));
export const kvSet = (key, value) => transact(['kv'], 'readwrite', (kv) => promisify(kv.put(value, key)));
export const kvDelete = (key) => transact(['kv'], 'readwrite', (kv) => promisify(kv.delete(key)));
