import { useSyncExternalStore } from 'react';

/** Nilai kecil yang dibagi antar komponen di luar pohon React (status koneksi, antrean, PWA). */
export function createStore(initial) {
    let value = initial;
    const listeners = new Set();
    const subscribe = (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    };
    const get = () => value;

    return {
        get,
        set(next) {
            if (Object.is(next, value)) return;
            value = next;
            listeners.forEach((l) => l());
        },
        subscribe,
        use: () => useSyncExternalStore(subscribe, get, () => initial),
    };
}
