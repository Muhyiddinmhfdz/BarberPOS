import { outletHeader } from './pageOutlet';

/**
 * Kirim data ke Laravel pakai JavaScript (fetch) dan terima JSON.
 *
 * - Cookie session ikut terkirim (same-origin), CSRF dari cookie XSRF-TOKEN.
 * - Semua kegagalan dilempar sebagai HttpError dengan pesan yang siap ditampilkan,
 *   jadi pemanggil cukup: try { await http.post(...) } catch (e) { toast.error(e.message) }.
 */
export class HttpError extends Error {
    constructor(status, message, payload = {}) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
        this.payload = payload;
        /** Error validasi Laravel (422): { field: 'pesan pertama' } */
        this.errors = Object.fromEntries(Object.entries(payload.errors ?? {}).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
    }

    get isValidation() {
        return this.status === 422;
    }
}

const FRIENDLY = {
    0: 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.',
    401: 'Sesi login berakhir. Silakan login ulang.',
    403: 'Anda tidak punya akses untuk melakukan aksi ini.',
    404: 'Data tidak ditemukan. Mungkin sudah dihapus atau milik outlet lain.',
    409: 'Data bentrok dengan perubahan lain. Muat ulang halaman lalu coba lagi.',
    419: 'Halaman kedaluwarsa. Muat ulang halaman (F5) lalu coba lagi.',
    422: 'Periksa kembali isian yang ditandai merah.',
    429: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.',
    500: 'Terjadi kesalahan di server. Silakan coba lagi.',
    503: 'Server sedang pemeliharaan. Coba lagi beberapa saat.',
};

const xsrfToken = () => decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? '');

/** body = objek (dikirim JSON) atau FormData (unggah file, mis. logo). */
export async function request(url, { method = 'GET', body, timeout = 20000 } = {}) {
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    let response;

    try {
        response = await fetch(url, {
            method,
            credentials: 'same-origin',
            signal: controller.signal,
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }),
                ...(method !== 'GET' && { 'X-XSRF-TOKEN': xsrfToken(), ...outletHeader() }),
            },
            body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        });
    } catch (e) {
        const message = e.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi.' : FRIENDLY[0];
        throw new HttpError(0, message);
    } finally {
        clearTimeout(timer);
    }

    let payload = {};
    try {
        payload = await response.json();
    } catch {
        // Balasan bukan JSON (mis. halaman error HTML) -> pakai pesan standar.
    }

    if (!response.ok) {
        // Pesan dari server dipakai untuk 4xx yang sudah ramah; 5xx & sisanya pakai pesan standar.
        const useServer = payload.message && ![401, 419, 500].includes(response.status);
        const fallback = FRIENDLY[response.status] ?? `Permintaan gagal (${response.status}).`;
        throw new HttpError(response.status, response.status === 422 ? FRIENDLY[422] : useServer ? payload.message : fallback, payload);
    }

    return payload;
}

export const http = {
    get: (url) => request(url),
    post: (url, body = {}, options = {}) => request(url, { method: 'POST', body, ...options }),
    put: (url, body = {}) => request(url, { method: 'PUT', body }),
    patch: (url, body = {}) => request(url, { method: 'PATCH', body }),
    delete: (url) => request(url, { method: 'DELETE' }),
    upload: (url, formData) => request(url, { method: 'POST', body: formData, timeout: 60000 }),
};
