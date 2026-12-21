/**
 * Perhitungan keranjang di layar POS.
 *
 * Rumus diskon SAMA PERSIS dengan App\Enums\DiscountType::apply() di server
 * (bilangan bulat, persen dalam basis poin), jadi total yang dilihat kasir
 * = total yang disimpan. Server tetap menghitung ulang semuanya.
 */

/** "12,5" -> 12.5 ; "Rp 5.000" -> 5000 (untuk nominal). */
export function parseDiscount(type, raw) {
    if (raw === '' || raw === null || raw === undefined) return 0;
    if (type === 'percent') {
        const n = parseFloat(String(raw).replace(',', '.').replace(/[^\d.]/g, ''));
        return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
    }
    const digits = String(raw).replace(/\D/g, '');
    return digits ? Number(digits.slice(0, 12)) : 0;
}

/** Besar potongan dalam rupiah, tidak pernah lebih dari base. */
export function discountAmount(type, value, base) {
    if (!type || !value || value <= 0) return 0;
    const amount = type === 'percent' ? Math.floor((base * Math.round(value * 100) + 5000) / 10000) : Math.round(value);
    return Math.max(0, Math.min(base, amount));
}

/** Pesan jika diskon melewati batas (sama dengan validasi server). */
export function discountError(type, value, base) {
    if (!type || !value) return null;
    if (type === 'percent' && value > 100) return 'Maksimal 100%.';
    if (type === 'amount' && value > base) return 'Melebihi harga.';
    return null;
}

export function computeLine(line) {
    const subtotal = line.price * line.quantity;
    const value = parseDiscount(line.discount_type, line.discount_value);
    const discount = discountAmount(line.discount_type, value, subtotal);
    return { subtotal, discount, total: subtotal - discount, error: discountError(line.discount_type, value, subtotal) };
}

export function computeTotals(cart) {
    const lines = cart.lines.map((l) => ({ ...l, ...computeLine(l) }));
    const subtotal = lines.reduce((s, l) => s + l.subtotal, 0);
    const itemDiscount = lines.reduce((s, l) => s + l.discount, 0);
    const afterItems = subtotal - itemDiscount;
    const value = parseDiscount(cart.discount.type, cart.discount.value);
    const discount = discountAmount(cart.discount.type, value, afterItems);

    return {
        lines,
        count: lines.reduce((s, l) => s + l.quantity, 0),
        subtotal,
        itemDiscount,
        discount,
        discountError: discountError(cart.discount.type, value, afterItems),
        total: afterItems - discount,
        hasError: lines.some((l) => l.error) || !!discountError(cart.discount.type, value, afterItems),
    };
}

/** Data yang dikirim ke POST /pos/api/transactions (hanya ID, jumlah, diskon). */
export function toPayload(cart, uuid, payments) {
    const disc = (type, raw) => {
        const value = parseDiscount(type, raw);
        return value > 0 ? { discount_type: type, discount_value: value } : {};
    };

    return {
        uuid,
        customer_id: cart.customer?.id ?? null,
        notes: cart.notes || null,
        ...disc(cart.discount.type, cart.discount.value),
        items: cart.lines.map((l) => ({
            type: l.type,
            id: l.id,
            quantity: l.quantity,
            // satu barber untuk semua layanan di transaksi ini (produk tanpa barber)
            barber_id: l.type === 'service' ? cart.barber_id || null : null,
            ...disc(l.discount_type, l.discount_value),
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
