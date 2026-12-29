import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { toast } from '../../components/Toast';
import { cx } from '../../components/ui';
import { formatRupiah } from '../../lib/format';
import { whatsappNumber, whatsappUrl } from '../../lib/whatsapp';

const messageOf = (r) => `Terima kasih sudah datang ke ${r.outlet.name} 🙏\nTotal: ${formatRupiah(r.total)}\nLihat struk: ${r.share_url}`;

/** Alamat lokal / jaringan outlet: link tidak bisa dibuka dari HP pelanggan. */
const isLocal = (url) => /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/.test(new URL(url).hostname);

/** Kirim struk digital: buka WhatsApp dengan pesan + link struk, atau salin link-nya. */
export default function ShareReceipt({ receipt: r }) {
    const [open, setOpen] = useState(false);
    const [phone, setPhone] = useState('');
    const [copyFailed, setCopyFailed] = useState(false);

    useEffect(() => {
        setOpen(false);
        setPhone(r.customer_phone ?? '');
        setCopyFailed(false);
    }, [r.uuid]); // eslint-disable-line react-hooks/exhaustive-deps

    if (r.pending) return <p className="text-center text-xs text-slate-500">Struk bisa dikirim lewat WhatsApp dari menu Transaksi setelah perangkat online.</p>;
    if (!r.share_url || r.voided) return null;

    const number = whatsappNumber(phone);
    const invalid = phone.trim() !== '' && !number;

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(r.share_url);
            toast.success('Link struk disalin.');
        } catch {
            setCopyFailed(true); // browser menolak akses clipboard: tampilkan link untuk disalin manual
        }
    };

    const mainButton = 'flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 py-2.5 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100';
    const saved = whatsappNumber(r.customer_phone);

    // Nomor pelanggan sudah ada: sekali klik langsung ke chat WhatsApp-nya.
    if (!open && saved) {
        return (
            <div>
                <a href={whatsappUrl(saved, messageOf(r))} target="_blank" rel="noopener noreferrer" className={mainButton}>
                    <Icon name="chat" className="h-4 w-4" /> Kirim struk ke WA {r.customer_phone}
                </a>
                <button type="button" onClick={() => setOpen(true)} className="mt-1.5 w-full text-center text-xs text-slate-500 hover:text-slate-700 hover:underline">
                    Nomor lain / salin link
                </button>
            </div>
        );
    }

    if (!open) {
        return (
            <button type="button" onClick={() => setOpen(true)} className={mainButton}>
                <Icon name="chat" className="h-4 w-4" /> Kirim struk WhatsApp
            </button>
        );
    }

    return (
        <div className="space-y-2 rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200">
            <label className="block text-sm font-medium text-slate-700">
                Nomor WhatsApp pelanggan
                <input
                    type="tel"
                    autoFocus
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    maxLength={20}
                    placeholder="08xxxxxxxxxx"
                    aria-invalid={invalid}
                    className={cx('mt-1 w-full rounded-lg text-sm focus:border-emerald-500 focus:ring-emerald-500', invalid ? 'border-red-400' : 'border-slate-300')}
                />
            </label>
            <p className={cx('text-xs', invalid ? 'text-red-600' : 'text-slate-600')}>
                {invalid ? 'Nomor belum benar. Contoh: 081234567890.' : phone.trim() ? 'WhatsApp terbuka dengan pesan siap kirim.' : 'Boleh dikosongkan, lalu pilih kontaknya di WhatsApp.'}
            </p>
            <div className="flex gap-2">
                <button type="button" onClick={copy} className="flex-1 rounded-lg bg-white py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
                    Salin link
                </button>
                <a
                    href={invalid ? undefined : whatsappUrl(number, messageOf(r))}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-disabled={invalid}
                    className={cx('flex-1 rounded-lg py-2.5 text-center text-sm font-semibold text-white', invalid ? 'cursor-not-allowed bg-slate-300' : 'bg-emerald-700 hover:bg-emerald-800')}
                >
                    Buka WhatsApp
                </a>
            </div>
            {copyFailed && (
                <input readOnly value={r.share_url} onFocus={(e) => e.target.select()} aria-label="Link struk" className="w-full rounded-lg border-slate-300 bg-white text-xs text-slate-700" />
            )}
            {isLocal(r.share_url) && <p className="text-xs text-amber-800">Aplikasi masih di alamat lokal, jadi link belum bisa dibuka dari HP pelanggan.</p>}
        </div>
    );
}
