/**
 * Service worker Barber POS. Ditulis ke public/sw.js saat `npm run build` (lihat vite.config.js),
 * dengan versi dan daftar file layar POS yang harus tersedia offline.
 *
 * Hanya mengurus file aplikasi dan halaman POS. Data (katalog, pelanggan, transaksi tertunda)
 * ada di IndexedDB dan dikelola React (features/offline); API & POST tidak pernah disentuh.
 */
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__; // eslint-disable-line no-undef

const ASSET_PREFIX = 'barberpos-assets-';
const ASSETS = ASSET_PREFIX + VERSION;
const PAGES = 'barberpos-pages'; // HTML /pos milik user yang login; dihapus saat logout
const RUNTIME = 'barberpos-runtime'; // font & logo
const POS = '/pos';
const NAVIGATION_TIMEOUT = 6000;

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(ASSETS).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            await self.clients.claim();
            // HTML POS yang tersimpan menunjuk ke file versi lama: ambil ulang sebelum file lama dibuang.
            if (await caches.match(POS, { cacheName: PAGES, ignoreVary: true })) await cachePos();
            else await dropOldAssets();
        })(),
    );
});

self.addEventListener('message', (event) => {
    if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
    if (event.data?.type === 'CACHE_POS') event.waitUntil(cachePos());
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);

    if (url.origin === self.location.origin) {
        if (request.mode === 'navigate') event.respondWith(navigate(event, url));
        else if (url.pathname.startsWith('/build/assets/') || url.pathname.startsWith('/icons/')) event.respondWith(cacheFirst(event, ASSETS));
        else if (url.pathname.startsWith('/storage/') && request.destination === 'image') event.respondWith(staleWhileRevalidate(event, RUNTIME));
    } else if (url.hostname === 'fonts.bunny.net') {
        event.respondWith(cacheFirst(event, RUNTIME));
    }
});

async function dropOldAssets() {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(ASSET_PREFIX) && name !== ASSETS).map((name) => caches.delete(name)));
}

/** Simpan halaman POS untuk user & outlet yang sedang login. Gagal = salinan lama tetap dipakai. */
async function cachePos() {
    try {
        const response = await fetch(POS, {
            credentials: 'same-origin',
            cache: 'no-store',
            // Ditandai ajax agar Laravel tidak mencatatnya sebagai "halaman sebelumnya".
            headers: { Accept: 'text/html', 'X-Requested-With': 'XMLHttpRequest' },
        });
        const isPage = response.ok && !response.redirected && response.headers.get('content-type')?.includes('text/html');
        if (!isPage) return;

        await (await caches.open(PAGES)).put(POS, response);
        await dropOldAssets();
    } catch {
        // sedang offline
    }
}

async function navigate(event, url) {
    const saved = url.pathname === POS ? await caches.match(POS, { cacheName: PAGES, ignoreVary: true }) : null;

    try {
        // Sinyal lemah: jangan biarkan kasir menunggu lama kalau POS sudah tersimpan.
        const response = await (saved ? withTimeout(fetch(event.request), NAVIGATION_TIMEOUT) : fetch(event.request));
        return saved && response.status >= 500 ? saved : response;
    } catch {
        return saved ?? (await caches.match('/offline.html')) ?? Response.error();
    }
}

function withTimeout(promise, ms) {
    return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
}

const cacheable = (response) => response.ok || response.type === 'opaque';

async function cacheFirst(event, name) {
    const cached = await caches.match(event.request, { ignoreVary: true });
    if (cached) return cached;
    const response = await fetch(event.request);
    if (cacheable(response)) {
        const copy = response.clone();
        event.waitUntil(caches.open(name).then((cache) => cache.put(event.request, copy)));
    }
    return response;
}

async function staleWhileRevalidate(event, name) {
    const cache = await caches.open(name);
    const cached = await cache.match(event.request, { ignoreVary: true });
    const fresh = fetch(event.request).then(async (response) => {
        if (cacheable(response)) await cache.put(event.request, response.clone());
        return response;
    });
    if (!cached) return fresh;
    event.waitUntil(fresh.catch(() => {}));
    return cached;
}
