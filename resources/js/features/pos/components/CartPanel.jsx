import { useEffect, useState } from 'react';
import Icon from '../../../components/Icon';
import { cx } from '../../../components/ui';
import { formatRupiah } from '../../../lib/format';
import CartLine from './CartLine';
import CustomerPicker from './CustomerPicker';
import DiscountInput from './DiscountInput';

/** Keranjang: pelanggan, item, diskon transaksi, total, tombol Bayar & Sync. */
export default function CartPanel({ cart, totals, dispatch, barbers, customersUrl, online, errors, onPay }) {
    const [showDiscount, setShowDiscount] = useState(!!cart.discount.value);
    const empty = cart.lines.length === 0;
    const pendingSync = 0;

    // Keranjang dikosongkan (transaksi selesai): tutup kolom diskon.
    useEffect(() => {
        if (empty) setShowDiscount(false);
    }, [empty]); // nanti: jumlah transaksi offline yang menunggu dikirim

    // Error barber dari server ditampilkan di pilihan barber, bukan di baris item.
    const barberError = Object.entries(errors).find(([k]) => k.endsWith('.barber_id'))?.[1];
    const lineError = (i) => Object.entries(errors).find(([k]) => k.startsWith(`items.${i}.`) && !k.endsWith('.barber_id'))?.[1];
    const blocked = empty || totals.hasError || !online;

    return (
        <aside className="flex max-h-full min-h-0 w-full shrink-0 flex-col rounded-xl bg-white shadow-sm ring-1 ring-slate-200 lg:w-[26rem]">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <h2 className="flex items-center gap-2 font-semibold text-slate-900">
                    <Icon name="cart" className="h-5 w-5 text-slate-500" /> Keranjang
                    {totals.count > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">{totals.count}</span>}
                </h2>
                {!empty && (
                    <button
                        type="button"
                        onClick={() => window.confirm('Kosongkan keranjang?') && dispatch({ type: 'clear' })}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                        Kosongkan
                    </button>
                )}
            </div>

            <div className="space-y-2 border-b border-slate-100 p-3">
                <CustomerPicker url={customersUrl} customer={cart.customer} onChange={(customer) => dispatch({ type: 'set', changes: { customer } })} />
                <div className="relative">
                    <Icon name="scissors" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <select
                        value={cart.barber_id ?? ''}
                        onChange={(e) => dispatch({ type: 'set', changes: { barber_id: e.target.value ? Number(e.target.value) : '' } })}
                        className={cx(
                            'w-full rounded-lg border-slate-200 pl-9 text-sm focus:border-amber-500 focus:ring-amber-500',
                            !cart.barber_id && 'text-slate-400',
                            barberError && 'border-red-400',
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
                    {barberError && <p className="mt-1 text-xs text-red-600">{barberError}</p>}
                </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
                {empty ? (
                    <div className="flex h-full min-h-[10rem] flex-col items-center justify-center p-8 text-center text-sm text-slate-400">
                        <Icon name="cart" className="mb-2 h-10 w-10 text-slate-200" />
                        Belum ada item.
                        <span className="mt-1 text-xs">Klik layanan / produk di sebelah kiri.</span>
                    </div>
                ) : (
                    <ul className="divide-y divide-slate-100">
                        {totals.lines.map((line, i) => (
                            <CartLine key={line.key} line={line} dispatch={dispatch} serverError={lineError(i)} />
                        ))}
                    </ul>
                )}
            </div>

            <div className="space-y-2 border-t border-slate-100 p-4">
                <Row label="Subtotal" value={formatRupiah(totals.subtotal)} />
                {totals.itemDiscount > 0 && <Row label="Diskon item" value={`-${formatRupiah(totals.itemDiscount)}`} className="text-emerald-700" />}

                <div>
                    <div className="flex items-center justify-between text-sm">
                        <button
                            type="button"
                            disabled={empty}
                            onClick={() => {
                                if (showDiscount) dispatch({ type: 'set', changes: { discount: { ...cart.discount, value: '' } } });
                                setShowDiscount(!showDiscount);
                            }}
                            className="inline-flex items-center gap-1 font-medium text-amber-700 hover:text-amber-800 disabled:text-slate-300"
                        >
                            <Icon name={showDiscount ? 'x' : 'percent'} className="h-3.5 w-3.5" />
                            {showDiscount ? 'Hapus diskon transaksi' : 'Diskon transaksi'}
                        </button>
                        {totals.discount > 0 && <span className="tabular-nums text-emerald-700">-{formatRupiah(totals.discount)}</span>}
                    </div>
                    {showDiscount && (
                        <div className="mt-2">
                            <DiscountInput
                                size="sm"
                                type={cart.discount.type}
                                value={cart.discount.value}
                                error={totals.discountError ?? errors.discount_value}
                                onChange={(discount) => dispatch({ type: 'set', changes: { discount } })}
                            />
                        </div>
                    )}
                </div>

                <div className="flex items-end justify-between border-t border-dashed border-slate-200 pt-3">
                    <span className="font-semibold text-slate-700">Total</span>
                    <span className="text-2xl font-bold tabular-nums text-slate-900">{formatRupiah(totals.total)}</span>
                </div>

                <button
                    type="button"
                    disabled={blocked}
                    onClick={onPay}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3.5 text-lg font-bold text-slate-900 shadow-sm transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
                    title="Bayar (F2)"
                >
                    Bayar <kbd className="hidden rounded bg-amber-300/60 px-1.5 text-xs font-semibold sm:inline">F2</kbd>
                </button>
                {!online && <p className="text-center text-xs text-red-600">Sedang offline. Pembayaran bisa dilakukan setelah koneksi kembali.</p>}

                <button
                    type="button"
                    disabled
                    className={cx('flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 py-2 text-sm font-medium text-slate-500', 'disabled:opacity-60')}
                    title="Mode offline & sync belum aktif"
                >
                    <Icon name="sync" className="h-4 w-4" /> Sync ({pendingSync} tertunda)
                </button>
            </div>
        </aside>
    );
}

function Row({ label, value, className }) {
    return (
        <div className={cx('flex items-center justify-between text-sm text-slate-600', className)}>
            <span>{label}</span>
            <span className="tabular-nums">{value}</span>
        </div>
    );
}
