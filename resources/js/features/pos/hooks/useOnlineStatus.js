import { useSyncExternalStore } from 'react';

const subscribe = (callback) => {
    window.addEventListener('online', callback);
    window.addEventListener('offline', callback);

    return () => {
        window.removeEventListener('online', callback);
        window.removeEventListener('offline', callback);
    };
};

/** true jika browser sedang online. Otomatis berubah saat koneksi putus/tersambung. */
export function useOnlineStatus() {
    return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}
