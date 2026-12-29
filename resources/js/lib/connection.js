import { createStore } from './store';

/**
 * Status koneksi ke SERVER, bukan sekadar Wi-Fi: navigator.onLine tetap true
 * walau internet outlet mati, jadi server juga dicek berkala lewat /up.
 */
const online = createStore(typeof navigator === 'undefined' ? true : navigator.onLine);

const PING_ONLINE = 30000;
const PING_OFFLINE = 10000;
const PING_TIMEOUT = 5000;

let users = 0;
let timer = null;
let checking = null;
let slow = 0;

/** Server terjangkau? Sekaligus memperbarui status. */
export function checkConnection() {
    checking ??= ping().finally(() => (checking = null));
    return checking;
}

async function ping() {
    if (!navigator.onLine) {
        online.set(false);
        return false;
    }
    try {
        const response = await fetch('/up', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(PING_TIMEOUT) });
        slow = 0;
        online.set(response.ok);
    } catch (e) {
        // Sekali lambat belum tentu putus (server sedang sibuk); dua kali berturut-turut dianggap putus.
        slow = e.name === 'TimeoutError' ? slow + 1 : 2;
        if (slow >= 2) online.set(false);
    }
    return online.get();
}

/** Dipanggil saat pengiriman data gagal karena jaringan. */
export const markOffline = () => online.set(false);
export const isOnline = () => online.get();

function schedule() {
    clearTimeout(timer);
    if (!users) return;
    timer = setTimeout(
        async () => {
            if (document.visibilityState === 'visible') await checkConnection();
            schedule();
        },
        online.get() ? PING_ONLINE : PING_OFFLINE,
    );
}

/** Pantau koneksi selama ada layar yang membutuhkannya. Mengembalikan fungsi untuk berhenti. */
export function watchConnection() {
    const recheck = () => document.visibilityState === 'visible' && checkConnection().then(schedule);
    const wentOffline = () => {
        online.set(false);
        schedule();
    };
    users += 1;
    const unsubscribe = online.subscribe(schedule);
    window.addEventListener('online', recheck);
    window.addEventListener('offline', wentOffline);
    document.addEventListener('visibilitychange', recheck);
    recheck();
    schedule();

    return () => {
        users -= 1;
        unsubscribe();
        window.removeEventListener('online', recheck);
        window.removeEventListener('offline', wentOffline);
        document.removeEventListener('visibilitychange', recheck);
        schedule();
    };
}

/** true jika server terjangkau. */
export const useOnline = online.use;
