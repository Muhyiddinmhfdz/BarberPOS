import { createStore } from './store';

/** Pasang service worker, tawarkan versi baru, dan simpan ajakan "install aplikasi" dari browser. */
const waitingWorker = createStore(null);
const installEvent = createStore(null);

const supported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;

export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/** iPhone/iPad tidak punya dialog install otomatis; user harus lewat menu Bagikan. */
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function startPwa() {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        installEvent.set(e);
    });
    window.addEventListener('appinstalled', () => installEvent.set(null));

    if (!supported) return;

    // `npm run dev`: file dari server Vite tidak boleh tertahan di cache.
    if (!import.meta.env.PROD) {
        navigator.serviceWorker.getRegistrations().then((list) => list.forEach((r) => r.unregister()));
        return;
    }

    window.addEventListener('load', register);
    if (document.readyState === 'complete') register();
}

let registered = false;
async function register() {
    if (registered) return;
    registered = true;
    try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        const track = (worker) => {
            const check = () => worker.state === 'installed' && navigator.serviceWorker.controller && waitingWorker.set(worker);
            worker.addEventListener('statechange', check);
            check();
        };
        if (registration.waiting) track(registration.waiting);
        registration.addEventListener('updatefound', () => registration.installing && track(registration.installing));

        // Aplikasi di tablet kasir jarang ditutup: cek versi baru tiap jam.
        setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000);
    } catch (e) {
        console.warn('Service worker gagal dipasang, mode offline tidak tersedia.', e);
    }
}

export const useUpdateReady = () => Boolean(waitingWorker.use());

export function applyUpdate() {
    const worker = waitingWorker.get();
    if (!worker) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    worker.postMessage({ type: 'SKIP_WAITING' });
}

export function useInstallPrompt() {
    const event = installEvent.use();
    return {
        canInstall: Boolean(event) && !isStandalone(),
        showIosHint: isIos() && !isStandalone(),
        install: async () => {
            if (!event) return;
            await event.prompt();
            installEvent.set(null);
        },
    };
}

/** Simpan halaman POS (user & outlet saat ini) agar bisa dibuka tanpa internet. */
export async function savePosPage() {
    if (!supported || !import.meta.env.PROD) return;
    const registration = await navigator.serviceWorker.ready;
    registration.active?.postMessage({ type: 'CACHE_POS' });
}

export async function forgetPosPage() {
    if ('caches' in window) await caches.delete('barberpos-pages');
}
