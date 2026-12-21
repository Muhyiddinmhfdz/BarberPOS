import Icon from '../../../components/Icon';
import Modal from '../../../components/Modal';
import { formatRupiah } from '../../../lib/format';

/** Struk setelah transaksi tersimpan. Bisa dicetak (printer thermal / PDF) lewat dialog print browser. */
export default function ReceiptModal({ receipt, onClose }) {
    if (!receipt) return null;

    return (
        <Modal show onClose={onClose} maxWidth="max-w-md">
            <div className="flex max-h-[90vh] flex-col">
                <div className="flex flex-col items-center border-b border-slate-100 px-5 py-4 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                        <Icon name="check" className="h-6 w-6" />
                    </span>
                    <p className="mt-2 text-lg font-bold text-slate-900">Pembayaran berhasil</p>
                    {receipt.change_amount > 0 && (
                        <p className="mt-1 text-sm text-slate-600">
                            Kembalian <span className="text-2xl font-bold tabular-nums text-emerald-600">{formatRupiah(receipt.change_amount)}</span>
                        </p>
                    )}
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-4">
                    <Receipt receipt={receipt} />
                </div>

                <div className="flex gap-2 border-t border-slate-100 p-4">
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 py-3 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <Icon name="printer" className="h-5 w-5" /> Cetak
                    </button>
                    <button
                        type="button"
                        autoFocus
                        onClick={onClose}
                        className="flex flex-[2] items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 font-semibold text-white hover:bg-slate-800"
                    >
                        Transaksi Baru
                    </button>
                </div>
            </div>
        </Modal>
    );
}

/** Isi struk; elemen #receipt-print juga dipakai saat mencetak (lihat app.css @media print). */
function Receipt({ receipt: r }) {
    return (
        <div id="receipt-print" className="mx-auto max-w-xs bg-white p-4 font-mono text-xs leading-relaxed text-slate-800 shadow-sm ring-1 ring-slate-200">
            <div className="text-center">
                <p className="text-sm font-bold">{r.outlet.name}</p>
                {r.outlet.address && <p>{r.outlet.address}</p>}
                {r.outlet.phone && <p>Telp. {r.outlet.phone}</p>}
            </div>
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
                    {item.barber && <p className="text-slate-500">  Kapster: {item.barber}</p>}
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
                    {p.reference && <p className="text-slate-500">  Ref: {p.reference}</p>}
                </div>
            ))}
            {r.change_amount > 0 && <Line left="Kembalian" right={formatRupiah(r.change_amount)} />}
            {r.notes && (
                <>
                    <Divider />
                    <p>Catatan: {r.notes}</p>
                </>
            )}
            <Divider />
            <p className="text-center">Terima kasih atas kunjungan Anda</p>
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
