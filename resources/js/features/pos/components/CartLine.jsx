import { useState } from 'react';
import Icon from '../../../components/Icon';
import { cx } from '../../../components/ui';
import { formatRupiah } from '../../../lib/format';
import DiscountInput from './DiscountInput';

/** Satu baris keranjang: jumlah, barber (khusus layanan), diskon item, hapus. */
export default function CartLine({ line, barbers, dispatch, disabled, serverError }) {
    const [showDiscount, setShowDiscount] = useState(!!line.discount_value);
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
                <div className="text-right">
                    {line.discount > 0 && <p className="text-xs tabular-nums text-slate-400 line-through">{formatRupiah(line.subtotal)}</p>}
                    <p className="font-semibold tabular-nums text-slate-900">{formatRupiah(line.total)}</p>
                </div>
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

                {line.type === 'service' && (
                    <select
                        value={line.barber_id}
                        disabled={disabled}
                        onChange={(e) => update({ barber_id: e.target.value ? Number(e.target.value) : '' })}
                        className={cx(
                            'min-w-0 flex-1 rounded-lg border-slate-200 py-1.5 text-sm focus:border-amber-500 focus:ring-amber-500',
                            !line.barber_id && 'text-slate-400',
                        )}
                        aria-label="Barber"
                    >
                        <option value="">Barber (opsional)</option>
                        {barbers.map((b) => (
                            <option key={b.id} value={b.id} className="text-slate-900">
                                {b.name}
                            </option>
                        ))}
                    </select>
                )}

                <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                        if (showDiscount) update({ discount_value: '' });
                        setShowDiscount(!showDiscount);
                    }}
                    className={cx(
                        'ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium',
                        showDiscount || line.discount > 0 ? 'bg-amber-100 text-amber-800' : 'text-slate-500 hover:bg-slate-100',
                    )}
                >
                    <Icon name="percent" className="h-3.5 w-3.5" /> {line.discount > 0 ? `-${formatRupiah(line.discount)}` : 'Diskon'}
                </button>
            </div>

            {showDiscount && (
                <div className="mt-2">
                    <DiscountInput
                        size="sm"
                        autoFocus
                        type={line.discount_type}
                        value={line.discount_value}
                        error={line.error}
                        onChange={({ type, value }) => update({ discount_type: type, discount_value: value })}
                    />
                </div>
            )}

            {serverError && <p className="mt-1.5 text-xs text-red-600">{serverError}</p>}
        </li>
    );
}
