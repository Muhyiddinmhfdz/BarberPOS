/**
 * Struk dalam format ESC/POS untuk printer thermal (58 mm = 32 kolom, 80 mm = 48 kolom).
 * Hanya karakter ASCII yang dikirim agar aman di semua printer murah.
 */

const ESC = 0x1b;
const GS = 0x1d;
const CMD = {
    init: [ESC, 0x40],
    left: [ESC, 0x61, 0],
    center: [ESC, 0x61, 1],
    boldOn: [ESC, 0x45, 1],
    boldOff: [ESC, 0x45, 0],
    big: [GS, 0x21, 0x11], // lebar & tinggi 2x
    tall: [GS, 0x21, 0x01], // tinggi 2x
    normal: [GS, 0x21, 0x00],
    feed: (n) => [ESC, 0x64, n],
    cut: [GS, 0x56, 0x42, 0x00], // potong sebagian (printer tanpa pisau mengabaikannya)
};

export const columnsFor = (paper) => (Number(paper) === 80 ? 48 : 32);

/** "Rp 45.000" tanpa simbol non-ASCII. */
const money = (n) =>
    (n < 0 ? '-' : '') +
    Math.abs(Math.round(n || 0))
        .toLocaleString('id-ID')
        .replace(/[^\d]/g, '.');

/** Buang aksen & karakter di luar ASCII yang bisa dicetak (spasi di depan dipertahankan untuk indentasi). */
export function ascii(text) {
    return String(text ?? '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/[\u2013\u2014]/g, '-')
        .replace(/\u2026/g, '...')
        .replace(/[^\x20-\x7e\n]/g, '');
}

/** Pecah teks panjang menjadi beberapa baris selebar `width` (per kata). */
export function wrap(text, width) {
    const lines = [];
    for (const paragraph of ascii(text).trim().split('\n')) {
        let line = '';
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
            for (let w = word; w.length; w = w.slice(width)) {
                const part = w.slice(0, width);
                if (!line) line = part;
                else if (line.length + 1 + part.length <= width) line += ' ' + part;
                else {
                    lines.push(line);
                    line = part;
                }
            }
        }
        lines.push(line);
    }
    return lines;
}

/** Kiri & kanan dalam satu baris; teks kiri dipotong jika terlalu panjang. */
export function pair(left, right, width) {
    const r = ascii(right);
    const l = ascii(left).slice(0, Math.max(0, width - r.length - 1));
    return l + ' '.repeat(Math.max(1, width - l.length - r.length)) + r;
}

class Builder {
    constructor(width) {
        this.width = width;
        this.bytes = [...CMD.init];
    }

    raw(cmd) {
        this.bytes.push(...cmd);
        return this;
    }

    text(line = '') {
        for (const ch of ascii(line)) this.bytes.push(ch.charCodeAt(0));
        this.bytes.push(0x0a);
        return this;
    }

    lines(text) {
        wrap(text, this.width).forEach((l) => this.text(l));
        return this;
    }

    pair(left, right) {
        return this.text(pair(left, right, this.width));
    }

    rule(char = '-') {
        return this.text(char.repeat(this.width));
    }

    build() {
        return new Uint8Array([...this.bytes, ...CMD.feed(4), ...CMD.cut]);
    }
}

/** Data struk dari POST /pos/api/transactions -> byte ESC/POS. */
export function receiptBytes(r, { paper = 58, reprint = false } = {}) {
    const width = columnsFor(paper);
    const b = new Builder(width);

    b.raw(CMD.center).raw(CMD.boldOn).raw(CMD.tall);
    wrap(r.outlet.name, width).forEach((l) => b.text(l));
    b.raw(CMD.normal).raw(CMD.boldOff);
    if (r.outlet.header) b.lines(r.outlet.header);
    if (r.outlet.address) r.outlet.address.split('\n').forEach((l) => b.lines(l));
    if (r.outlet.phone) b.text(`Telp. ${r.outlet.phone}`);
    if (r.voided) b.text('').raw(CMD.boldOn).raw(CMD.big).text('BATAL').raw(CMD.normal).raw(CMD.boldOff);
    if (reprint) b.text('-- CETAK ULANG --');
    b.raw(CMD.left).rule();

    b.pair('No', r.number).pair('Waktu', r.paid_at_local).pair('Kasir', r.cashier);
    if (r.customer) b.pair('Pelanggan', r.customer);
    b.rule();

    for (const item of r.items) {
        b.lines(item.name);
        b.pair(`  ${item.quantity} x ${money(item.price)}`, money(item.subtotal));
        if (item.discount_amount > 0) b.pair(`  ${item.discount_name ?? 'Diskon'}`, money(-item.discount_amount));
        if (item.barber) b.text(`  Kapster: ${item.barber}`.slice(0, width));
    }
    b.rule();

    b.pair('Subtotal', money(r.subtotal));
    if (r.item_discount > 0) b.pair('Diskon item', money(-r.item_discount));
    if (r.discount_amount > 0) b.pair(r.discount_name ?? 'Diskon', money(-r.discount_amount));
    b.raw(CMD.boldOn)
        .raw(CMD.tall)
        .pair('TOTAL', `Rp ${money(r.total)}`)
        .raw(CMD.normal)
        .raw(CMD.boldOff);
    b.rule();

    for (const p of r.payments) {
        b.pair(p.name, money(p.amount));
        if (p.reference) b.text(`  Ref: ${p.reference}`.slice(0, width));
    }
    if (r.change_amount > 0) b.raw(CMD.boldOn).pair('Kembalian', money(r.change_amount)).raw(CMD.boldOff);

    if (r.notes) {
        b.rule();
        b.lines(`Catatan: ${r.notes}`);
    }
    if (r.voided) {
        b.rule();
        b.lines(`Dibatalkan ${r.voided_at_local ?? ''} oleh ${r.voided_by ?? '-'}`);
        if (r.void_reason) b.lines(`Alasan: ${r.void_reason}`);
    }

    // Pesan penutup dari Setting (default: "Terima kasih atas kunjungan Anda").
    const footer = r.footer === undefined ? 'Terima kasih atas kunjungan Anda' : r.footer;
    if (footer) {
        b.rule().raw(CMD.center);
        footer.split('\n').forEach((l) => b.lines(l));
        b.raw(CMD.left);
    }
    return b.build();
}

/** Halaman tes printer. */
export function testBytes({ paper = 58, outlet = 'BarberPOS' } = {}) {
    const width = columnsFor(paper);
    const b = new Builder(width);
    b.raw(CMD.center).raw(CMD.boldOn).raw(CMD.big).text('TES PRINTER').raw(CMD.normal).raw(CMD.boldOff);
    b.lines(outlet).text(`Kertas ${paper} mm / ${width} kolom`).raw(CMD.left).rule();
    b.text('1234567890'.repeat(Math.ceil(width / 10)).slice(0, width));
    b.pair('Kiri', 'Kanan').rule('=');
    b.raw(CMD.center).text('Printer siap dipakai').raw(CMD.left);
    return b.build();
}
