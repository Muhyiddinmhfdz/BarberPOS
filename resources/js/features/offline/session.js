import { http } from '../../lib/http';
import { forgetPosPage, savePosPage } from '../../lib/pwa';
import { forgetSentOpening } from './cashOpening';
import { replaceCustomers } from './customers';
import { kvDelete, kvGet, kvSet } from './db';

/**
 * Data login & katalog terakhir di perangkat, supaya POS bisa dibuka tanpa internet.
 * Dihapus saat logout; transaksi yang belum terkirim tidak ikut terhapus.
 */
const KEY = 'bootstrap';
const FRESH_FOR = 10 * 60 * 1000;

/** Ambil data awal POS dari server lalu simpan untuk dipakai offline. Tanpa customersUrl: daftar pelanggan tidak diunduh ulang. */
export async function fetchBootstrap(url, customersUrl) {
    const data = await http.get(url);
    // Selisih jam server dengan jam perangkat, untuk waktu transaksi offline.
    const saved = { ...data, clock_offset: Date.parse(data.server_time) - Date.now(), saved_at: new Date().toISOString() };

    try {
        await kvSet(KEY, saved);
        await forgetSentOpening(data.outlet.id);
        savePosPage();
        if (data.outlet.receipt?.logo_url) new Image().src = data.outlet.receipt.logo_url;
        if (customersUrl) {
            http.get(`${customersUrl}?all=1`)
                .then((res) => replaceCustomers(res.data))
                .catch(() => {}); // daftar lama tetap dipakai
        }
    } catch (e) {
        console.warn('Data POS tidak bisa disimpan di perangkat, mode offline tidak tersedia.', e);
    }

    return saved;
}

/** Data tersimpan (cached: true), atau null jika perangkat belum pernah dipakai online. */
export async function savedBootstrap() {
    try {
        const data = await kvGet(KEY);
        return data ? { ...data, cached: true } : null;
    } catch {
        return null;
    }
}

/** Siapkan mode offline dari halaman mana pun, tanpa harus membuka POS dulu. Diperbarui berkala agar harga, stok & kas tidak basi. */
export async function prepareOffline({ userId, outletId, bootstrapUrl, customersUrl }) {
    const marker = `barberpos.offline.${userId}.${outletId}`;
    try {
        const [saved, at] = (sessionStorage.getItem('barberpos.offline') ?? '').split('@');
        if (saved === marker && Date.now() - Number(at) < FRESH_FOR) return;
        await fetchBootstrap(bootstrapUrl, customersUrl);
        sessionStorage.setItem('barberpos.offline', `${marker}@${Date.now()}`);
    } catch {
        // dicoba lagi di halaman berikutnya
    }
}

/** Logout / sesi berakhir: orang berikutnya tidak boleh membuka POS atas nama user ini. */
export async function forgetSession() {
    try {
        sessionStorage.removeItem('barberpos.offline');
        await Promise.all([kvDelete(KEY), replaceCustomers([]), forgetPosPage()]);
    } catch (e) {
        console.warn('Data offline gagal dihapus.', e);
    }
}
