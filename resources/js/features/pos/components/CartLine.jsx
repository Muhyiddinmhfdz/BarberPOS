import Icon from '../../../components/Icon';
import { cx } from '../../../components/ui';
import { formatRupiah } from '../../../lib/format';

/** Satu baris keranjang: jumlah dan hapus (diskon dipilih di modal Bayar). */
export default function CartLine({ line, dispatch, disabled, serverError }) {
    const update = (changes) => dispatch({ type: 'update', key: line.key, changes });
    const setQty = (q) => update({ quantity: Math.max(1, Math.min(999, q)) });

    return (
        <li className={cx('px-4 py-3', serverError && 'bg-red-50')}>
            <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug text-slate-900">{line.name}</p>
                    <p className="text-xs tabular-nums text-slate-500">
                        {formatRupiah(line.price)} {line.quantity > 1 && `× ${line.quantity}`}
                    </p>
                </div>
                <p className="font-semibold tabular-nums text-slate-900">{formatRupiah(line.subtotal)}</p>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
                <div className="flex items-center rounded-lg ring-1 ring-slate-200">
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => (line.quantity === 1 ? dispatch({ type: 'remove', key: line.key }) : setQty(line.quantity - 1))}
                        className="p-1.5 text-slate-500 hover:text-slate-900"
                        aria-label="Kurangi"
                    >
                        <Icon name={line.quantity === 1 ? 'trash' : 'minus'} className="h-4 w-4" />
                    </button>
                    <input
                        type="text"
                        inputMode="numeric"
                        value={line.quantity}
                        disabled={disabled}
                        onChange={(e) => setQty(Number(e.target.value.replace(/\D/g, '')) || 1)}
                        className="w-10 border-0 p-0 text-center text-sm font-semibold tabular-nums focus:ring-0"
                        aria-label="Jumlah"
                    />
                    <button type="button" disabled={disabled} onClick={() => setQty(line.quantity + 1)} className="p-1.5 text-slate-500 hover:text-slate-900" aria-label="Tambah">
                        <Icon name="plus" className="h-4 w-4" />
                    </button>
                </div>
            </div>

            {serverError && <p className="mt-1.5 text-xs text-red-600">{serverError}</p>}
        </li>
    );
}
