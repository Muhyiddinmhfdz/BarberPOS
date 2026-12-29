import { useEffect, useRef, useState } from 'react';
import Icon from '../../../components/Icon';
import Modal from '../../../components/Modal';
import { cx } from '../../../components/ui';
import { formatRupiah } from '../../../lib/format';
import ShareReceipt from '../../transactions/ShareReceipt';

/**
 * Struk setelah transaksi tersimpan.
 * Dicetak otomatis sesuai pengaturan printer perangkat ini (Bluetooth / dialog cetak browser),
 * dan bisa dicetak ulang dari tombol. reprint = dibuka dari daftar transaksi offline, tidak dicetak otomatis.
 */
export default function ReceiptModal({ receipt, onClose, printer, reprint = false }) {
    const [printed, setPrinted] = useState(null); // null | 'ok' | 'fail'
    const done = useRef(null);

    const printBluetooth = async (connectIfNeeded) => {
        const ok = await printer.printReceipt(receipt, { connectIfNeeded, reprint });
        setPrinted(ok ? 'ok' : 'fail');
    };

    // Cetak otomatis sekali per struk.
    useEffect(() => {
        if (!receipt) done.current = null;
        if (!receipt || done.current === receipt.uuid) return;
        done.current = receipt.uuid;
        setPrinted(null);
        if (reprint) return;
        const mode = printer.settings.autoPrint;
        if (mode === 'bluetooth' && printer.connected) printBluetooth(false);
        if (mode === 'browser') setTimeout(() => window.print(), 300);
    }, [receipt]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!receipt) return null;

    const busy = printer.status === 'printing' || printer.status === 'connecting';
    const btLabel = busy
        ? printer.status === 'connecting'
            ? 'Menghubungkan…'
            : 'Mencetak…'
        : printed === 'ok'
          ? 'Cetak ulang'
          : printer.connected
            ? 'Cetak struk'
            : 'Hubungkan & cetak';

    return (
        <Modal show onClose={onClose} maxWidth="max-w-md">
            <div className="flex max-h-[90dvh] flex-col">
                <div className="flex flex-col items-center border-b border-slate-100 px-5 py-4 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                        <Icon name="check" className="h-6 w-6" />
                    </span>
                    <p className="mt-2 text-lg font-bold text-slate-900">{reprint ? 'Struk transaksi' : 'Pembayaran berhasil'}</p>
                    {receipt.pending && <p className="mt-1 rounded-full bg-amber-100 px-3 py-0.5 text-xs font-semibold text-amber-800">Tersimpan di perangkat, dikirim otomatis saat online</p>}
                    {receipt.change_amount > 0 && (
                        <p className="mt-1 text-sm text-slate-600">
                            Kembalian <span className="text-2xl font-bold tabular-nums text-emerald-600">{formatRupiah(receipt.change_amount)}</span>
                        </p>
                    )}
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-4">
                    <Receipt receipt={receipt} />
                </div>

                <div className="space-y-2 border-t border-slate-100 p-4">
                    {printer.supported && (printed || printer.error) && (
                        <p
                            className={cx(
                                'flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-center text-xs font-medium',
                                printed === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700',
                            )}
                        >
                            <Icon name={printed === 'ok' ? 'check' : 'alert'} className="h-3.5 w-3.5" />
                            {printed === 'ok' ? `Struk terkirim ke ${printer.settings.deviceName ?? 'printer'}` : (printer.error ?? 'Struk gagal dicetak.')}
                        </p>
                    )}
                    <ShareReceipt receipt={receipt} />
                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => (printer.supported ? printBluetooth(true) : window.print())}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                            <Icon name="printer" className="h-5 w-5" /> {printer.supported ? btLabel : 'Cetak'}
                        </button>
                        <button
                            type="button"
                            autoFocus
                            onClick={onClose}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 font-semibold text-white hover:bg-slate-800"
                        >
                            {reprint ? 'Tutup' : 'Transaksi Baru'}
                        </button>
                    </div>
                    {printer.supported && (
                        <button type="button" onClick={() => window.print()} className="w-full text-center text-xs text-slate-500 hover:text-slate-700 hover:underline">
                            Cetak lewat browser (USB / PDF)
                        </button>
                    )}
                </div>
            </div>
        </Modal>
    );
}

/** Isi struk; elemen #receipt-print juga dipakai saat mencetak (lihat app.css @media print). */
export function Receipt({ receipt: r }) {
    return (
        <div id="receipt-print" className="mx-auto max-w-xs bg-white p-4 font-mono text-xs leading-relaxed text-slate-800 shadow-sm ring-1 ring-slate-200">
            <div className="text-center">
                {r.outlet.logo_url && <img src={r.outlet.logo_url} alt="" className="mx-auto mb-2 max-h-16 object-contain grayscale" />}
                <p className="text-sm font-bold">{r.outlet.name}</p>
                {r.outlet.header && <p className="italic">{r.outlet.header}</p>}
                {r.outlet.address && <p className="whitespace-pre-line">{r.outlet.address}</p>}
                {r.outlet.phone && <p>Telp. {r.outlet.phone}</p>}
            </div>
            {r.voided && <p className="mt-2 border-2 border-red-500 py-0.5 text-center text-sm font-bold tracking-widest text-red-600">*** BATAL ***</p>}
            <Divider />
            <Line left="No" right={r.number} />
            <Line left="Waktu" right={r.paid_at_local} />
            <Line left="Kasir" right={r.cashier} />
            {r.customer && <Line left="Pelanggan" right={r.customer} />}
            <Divider />
            {r.items.map((item, i) => (
                <div key={i} className="mb-1">
                    <p className="font-semibold">{item.name}</p>
                    <Line left={`${item.quantity} x ${formatRupiah(item.price)}`} right={formatRupiah(item.subtotal)} />
                    {item.discount_amount > 0 && <Line left={`  ${item.discount_name ?? 'Diskon'}`} right={`-${formatRupiah(item.discount_amount)}`} />}
                    {item.barber && <p className="text-slate-500"> Kapster: {item.barber}</p>}
                </div>
            ))}
            <Divider />
            <Line left="Subtotal" right={formatRupiah(r.subtotal)} />
            {r.item_discount > 0 && <Line left="Diskon item" right={`-${formatRupiah(r.item_discount)}`} />}
            {r.discount_amount > 0 && <Line left={r.discount_name ?? 'Diskon'} right={`-${formatRupiah(r.discount_amount)}`} />}
            <Line left={<b>TOTAL</b>} right={<b>{formatRupiah(r.total)}</b>} />
            <Divider />
            {r.payments.map((p, i) => (
                <div key={i}>
                    <Line left={p.name} right={formatRupiah(p.amount)} />
                    {p.reference && <p className="text-slate-500"> Ref: {p.reference}</p>}
                </div>
            ))}
            {r.change_amount > 0 && <Line left="Kembalian" right={formatRupiah(r.change_amount)} />}
            {r.notes && (
                <>
                    <Divider />
                    <p>Catatan: {r.notes}</p>
                </>
            )}
            {r.footer && (
                <>
                    <Divider />
                    <p className="whitespace-pre-line text-center">{r.footer}</p>
                </>
            )}
        </div>
    );
}

const Divider = () => <div className="my-2 border-t border-dashed border-slate-300" />;

function Line({ left, right }) {
    return (
        <div className="flex justify-between gap-3">
            <span>{left}</span>
            <span className="text-right tabular-nums">{right}</span>
        </div>
    );
}
