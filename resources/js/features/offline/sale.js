import { enqueue } from './queue';

/** Bagian tanggal & jam di zona waktu outlet. */
function localParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(date);
    return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

/** Alasan transaksi tidak boleh diproses offline (aturan outlet yang biasanya dicek server), atau null. */
export function offlineBlock(data, totals) {
    if (data.rules?.require_cash_session && !data.cash_session?.open) {
        return 'Kas belum dibuka. Isi modal awal dulu sebelum menerima pembayaran.';
    }
    if (!data.rules?.allow_negative_stock) {
        const wanted = {};
        totals.lines.filter((l) => l.type === 'product').forEach((l) => (wanted[l.id] = (wanted[l.id] ?? 0) + l.quantity));
        const short = data.catalog.products.find((p) => wanted[p.id] > p.stock);
        if (short) return `Stok ${short.name} tidak cukup (tersisa ${Math.max(0, short.stock)}).`;
    }
    return null;
}

/** Simpan transaksi di perangkat dan kembalikan struknya (bentuknya sama dengan App\Support\Receipt). */
export async function saveOfflineSale({ data, payload, totals, payments, barberId }) {
    const now = new Date(Date.now() + (data.clock_offset ?? 0));
    const t = localParts(now, data.timezone ?? 'Asia/Jakarta');
    const barber = data.catalog.barbers.find((b) => b.id === Number(barberId));
    const paid = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const build = (number) => ({
        uuid: payload.uuid,
        status: 'pending',
        error: null,
        sold_at: now.toISOString(),
        outlet: { id: data.outlet.id, name: data.outlet.name },
        payload: {
            ...payload,
            offline: {
                number,
                sold_at: now.toISOString(),
                catalog_version: data.catalog_version,
                cashier_id: data.user.id,
                outlet_id: data.outlet.id,
            },
        },
        receipt: {
            uuid: payload.uuid,
            number,
            pending: true,
            paid_at: now.toISOString(),
            paid_at_local: `${t.day}/${t.month}/${t.year} ${t.hour}:${t.minute}`,
            outlet: { name: data.outlet.name, address: data.outlet.address, phone: data.outlet.phone, ...data.outlet.receipt },
            footer: data.outlet.receipt?.footer,
            cashier: data.user.name,
            customer: totals.customer?.name ?? null,
            items: totals.lines.map((l) => ({
                type: l.type,
                name: l.name,
                price: l.price,
                quantity: l.quantity,
                subtotal: l.subtotal,
                discount_name: l.discountRef?.name ?? null,
                discount_amount: l.discount,
                total: l.total,
                barber: l.type === 'service' ? (barber?.name ?? null) : null,
            })),
            subtotal: totals.subtotal,
            item_discount: totals.itemDiscount,
            discount_name: totals.transactionDiscount?.name ?? null,
            discount_amount: totals.discount,
            total: totals.total,
            payments: payments.map((p) => {
                const method = data.catalog.payment_methods.find((m) => m.id === p.method_id);
                return { name: method.name, type: method.type, bank_account: method.bank_account, amount: Number(p.amount), reference: method.type === 'cash' ? null : p.reference || null };
            }),
            paid_amount: paid,
            change_amount: paid - totals.total,
            notes: payload.notes,
            voided: false,
        },
    });

    const entry = await enqueue({ outletCode: data.outlet.code, day: `${t.year}${t.month}${t.day}`, uuid: payload.uuid }, build);
    return entry.receipt;
}
