/** Nomor HP → format internasional tanpa "+" (08xx / 8xx / +62xx → 628xx); null bila tidak masuk akal. */
export function whatsappNumber(value) {
    const raw = String(value ?? '').trim();
    let digits = raw.replace(/\D/g, '');
    if (!raw.startsWith('+')) {
        if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
        else if (digits.startsWith('8')) digits = `62${digits}`;
    }
    return /^[1-9]\d{8,14}$/.test(digits) ? digits : null;
}

/** Link yang membuka WhatsApp dengan pesan siap kirim. Tanpa nomor: pengguna memilih kontak di WhatsApp. */
export const whatsappUrl = (number, message) => `https://wa.me/${number ?? ''}?text=${encodeURIComponent(message)}`;
