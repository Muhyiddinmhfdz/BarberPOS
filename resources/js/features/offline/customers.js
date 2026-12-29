import { HttpError } from '../../lib/http';
import { newUuid } from '../pos/lib/cart';
import { promisify, transact } from './db';

const LIMIT = 10;
const LOCAL = 'local:'; // pelanggan yang dibuat saat offline, belum punya id server
const LOCAL_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

/** Ganti daftar dari server; pelanggan buatan offline yang masih baru dipertahankan. */
export const replaceCustomers = (list) =>
    transact(['customers'], 'readwrite', async (store) => {
        const local = (await promisify(store.getAll())).filter((c) => c.key.startsWith(LOCAL) && Date.now() - c.created_at < LOCAL_MAX_AGE);
        const phones = new Set(list.map((c) => c.phone).filter(Boolean));
        store.clear();
        list.forEach((c) => store.put({ ...c, key: String(c.id) }));
        local.filter((c) => !c.phone || !phones.has(c.phone)).forEach((c) => store.put(c));
    });

export const removeLocalCustomer = (uuid) => transact(['customers'], 'readwrite', (store) => promisify(store.delete(LOCAL + uuid)));

/** Pencarian yang sama dengan CustomerSearchController: nama, atau nomor HP mulai 3 angka. */
export async function searchCustomers(query) {
    const all = await transact(['customers'], 'readonly', (store) => promisify(store.getAll()));
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');

    return all
        .filter((c) => !q || c.name.toLowerCase().includes(q) || (digits.length >= 3 && c.phone?.includes(digits)))
        .sort((a, b) => Number(b.is_member) - Number(a.is_member) || a.name.localeCompare(b.name, 'id'))
        .slice(0, LIMIT);
}

/** "+62 812-..." -> "0812..." (sama dengan App\Support\Sanitizer::phone). */
function normalizePhone(value) {
    const digits = (value ?? '').replace(/\D/g, '');
    return /^62/.test(digits) && (value.trim().startsWith('+') || digits.startsWith('628')) ? `0${digits.slice(2)}` : digits;
}

/** Simpan pelanggan baru di perangkat; dikirim bersama transaksinya. Aturannya sama dengan CustomerRequest. */
export async function createLocalCustomer(input) {
    const phone = normalizePhone(input.phone);
    const errors = {
        ...(!input.name && { name: 'Nama wajib diisi.' }),
        ...(phone && (phone.length < 8 || phone.length > 20) && { phone: 'Nomor telepon harus 8 sampai 20 angka.' }),
        ...(input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) && { email: 'Format email tidak valid.' }),
    };

    if (!errors.phone && phone) {
        const all = await transact(['customers'], 'readonly', (store) => promisify(store.getAll()));
        const owner = all.find((c) => c.phone === phone);
        if (owner) errors.phone = `Nomor telepon sudah terdaftar atas nama ${owner.name}.`;
    }
    if (Object.keys(errors).length) throw new HttpError(422, 'Periksa kembali isian yang ditandai merah.', { errors });

    const uuid = newUuid();
    const customer = {
        key: LOCAL + uuid,
        created_at: Date.now(),
        id: null,
        uuid,
        name: input.name,
        phone: phone || null,
        email: input.email || null,
        is_member: Boolean(input.is_member),
        notes: input.notes || null,
    };
    await transact(['customers'], 'readwrite', (store) => promisify(store.put(customer)));

    return customer;
}
