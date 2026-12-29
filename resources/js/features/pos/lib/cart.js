/**
 * Perhitungan keranjang di layar POS.
 *
 * Diskon dipilih dari master diskon di modal Bayar. Rumus diskon SAMA PERSIS dengan App\Enums\DiscountType::apply() di server
 * (bilangan bulat, persen dalam basis poin), jadi total yang dilihat kasir
 * = total yang disimpan. Server tetap menghitung ulang semuanya.
 */

/** Besar potongan dalam rupiah, tidak pernah lebih dari base. */
export function discountAmount(type, value, base) {
    if (!type || !value || value <= 0) return 0;
    const amount = type === 'percent' ? Math.floor((base * Math.round(value * 100) + 5000) / 10000) : Math.round(value);
    return Math.max(0, Math.min(base, amount));
}

/** Pilihan diskon kosong: { items: { [line.key]: discountId }, transaction: discountId }. */
export const emptyDiscounts = () => ({ items: {}, transaction: '' });

/**
 * Hitung total keranjang. Diskon dipilih dari master di modal Bayar;
 * ID yang sudah tidak ada di katalog (dinonaktifkan) diabaikan.
 */
export function computeTotals(cart, discounts = [], selected = emptyDiscounts()) {
    const find = (id, scope) => (id ? discounts.find((d) => d.id === Number(id) && d.scope === scope) ?? null : null);

    const lines = cart.lines.map((l) => {
        const subtotal = l.price * l.quantity;
        const discount = find(selected.items[l.key], 'item');
        const amount = discount ? discountAmount(discount.type, discount.value, subtotal) : 0;
        return { ...l, subtotal, discountRef: discount, discount: amount, total: subtotal - amount };
    });
    const subtotal = lines.reduce((s, l) => s + l.subtotal, 0);
    const itemDiscount = lines.reduce((s, l) => s + l.discount, 0);
    const afterItems = subtotal - itemDiscount;
    const trx = find(selected.transaction, 'transaction');
    const discount = trx ? discountAmount(trx.type, trx.value, afterItems) : 0;

    return {
        lines,
        count: lines.reduce((s, l) => s + l.quantity, 0),
        subtotal,
        itemDiscount,
        transactionDiscount: trx,
        discount,
        total: afterItems - discount,
    };
}

/** Data yang dikirim ke POST /pos/api/transactions (hanya ID dan jumlah; harga & diskon dihitung server). */
export function toPayload(cart, totals, uuid, payments) {
    const customer = cart.customer;
    return {
        uuid,
        customer_id: customer?.id ?? null,
        // Pelanggan yang dibuat tanpa koneksi belum punya id: dibuat server bersama transaksi ini.
        ...(customer &&
            !customer.id && {
                new_customer: {
                    uuid: customer.uuid,
                    name: customer.name,
                    phone: customer.phone,
                    email: customer.email ?? null,
                    is_member: customer.is_member,
                    notes: customer.notes ?? null,
                },
            }),
        notes: cart.notes || null,
        discount_id: totals.transactionDiscount?.id ?? null,
        items: totals.lines.map((l) => ({
            type: l.type,
            id: l.id,
            quantity: l.quantity,
            // satu kapster untuk semua layanan di transaksi ini (produk tanpa kapster)
            barber_id: l.type === 'service' ? cart.barber_id || null : null,
            discount_id: l.discountRef?.id ?? null,
        })),
        payments: payments.map((p) => ({ payment_method_id: p.method_id, amount: Number(p.amount) || 0, reference: p.reference || null })),
    };
}

/** UUID transaksi (cegah dobel saat tombol ditekan dua kali / koneksi putus). */
export function newUuid() {
    if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
}
