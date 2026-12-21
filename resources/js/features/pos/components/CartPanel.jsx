import Icon from '../../../components/Icon';
import { cx } from '../../../components/ui';
import { formatRupiah } from '../../../lib/format';
import BarberPicker from './BarberPicker';
import CartLine from './CartLine';
import CustomerPicker from './CustomerPicker';

/** Keranjang: pelanggan, kapster, item, total, tombol Bayar & Sync. Diskon dipilih di modal Bayar. */
export default function CartPanel({ cart, totals, dispatch, barbers, customersUrl, canCreateCustomer, online, errors, onPay }) {
    const empty = cart.lines.length === 0;
    const pendingSync = 0; // nanti: jumlah transaksi offline yang menunggu dikirim

    // Error barber dari server ditampilkan di pilihan barber, bukan di baris item.
    const barberError = Object.entries(errors).find(([k]) => k.endsWith('.barber_id'))?.[1];
    const lineError = (i) => Object.entries(errors).find(([k]) => k.startsWith(`items.${i}.`) && !k.endsWith('.barber_id'))?.[1];
    const blocked = empty || !online;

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
                <CustomerPicker
                    url={customersUrl}
                    canCreate={canCreateCustomer}
                    customer={cart.customer}
                    onChange={(customer) => dispatch({ type: 'set', changes: { customer } })}
                />
                <BarberPicker barbers={barbers} value={cart.barber_id || ''} error={barberError} onChange={(barber_id) => dispatch({ type: 'set', changes: { barber_id } })} />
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
                <div className="flex items-end justify-between">
                    <span>
                        <span className="block font-semibold text-slate-700">Total</span>
                        {!empty && <span className="text-xs text-slate-400">Diskon dipilih saat bayar</span>}
                    </span>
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
                    className={cx(
                        'flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 py-2 text-sm font-medium text-slate-500',
                        'disabled:opacity-60',
                    )}
                    title="Mode offline & sync belum aktif"
                >
                    <Icon name="sync" className="h-4 w-4" /> Sync ({pendingSync} tertunda)
                </button>
            </div>
        </aside>
    );
}
