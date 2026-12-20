/**
 * Pembungkus fetch untuk memanggil API Laravel dari React.
 *
 * - Cookie session dikirim otomatis (same-origin) -> user yang sama dengan halaman Blade.
 * - Header Accept JSON membuat Laravel membalas JSON (401/403/409/422), bukan redirect HTML.
 * - X-XSRF-TOKEN diambil dari cookie XSRF-TOKEN (dibuat Laravel) untuk request POST/PUT/DELETE.
 */
export class ApiError extends Error {
    constructor(status, message, payload = {}) {
        super(message);
        this.status = status;
        this.payload = payload;
    }
}

const xsrfToken = () => decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? '');

export async function api(url, { method = 'GET', body } = {}) {
    let response;

    try {
        response = await fetch(url, {
            method,
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...(body !== undefined && { 'Content-Type': 'application/json' }),
                ...(method !== 'GET' && { 'X-XSRF-TOKEN': xsrfToken() }),
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
    } catch {
        // fetch gagal total = tidak ada koneksi ke server.
        throw new ApiError(0, 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
    }

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new ApiError(response.status, payload.message ?? `Server error (${response.status})`, payload);
    }

    return payload;
}
