import Icon from '../../../components/Icon';
import { cx } from '../../../components/ui';
import { formatRupiah } from '../../../lib/format';
import CartLine from './CartLine';

/**
 * Keranjang: item, total, tombol Bayar & transaksi offline. Pelanggan, kapster & diskon dipilih di modal Bayar.
 * Di HP panel ini satu layar penuh (dibuka dari CartBar), onBack kembali ke katalog.
 */
export default function CartPanel({ cart, totals, dispatch, offline, errors, onPay, onSync, onBack, className }) {
    const empty = cart.lines.length === 0;
    const { unsent, failed, entries, openingUnsent } = offline;

    // Error kapster & diskon tampil di modal Bayar; di sini hanya masalah item (nonaktif, jumlah).
    const lineError = (i) => Object.entries(errors).find(([k]) => k.startsWith(`items.${i}.`) && !k.endsWith('.barber_id') && !k.endsWith('.discount_id'))?.[1];

    return (
        <aside className={cx('min-h-0 w-full flex-1 flex-col bg-white shadow-sm ring-1 ring-slate-200 md:w-80 md:flex-none md:rounded-xl xl:w-[26rem]', className)}>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <h2 className="flex items-center gap-2 font-semibold text-slate-900">
                    <button type="button" onClick={onBack} className="-my-1 -ml-2 rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Kembali ke katalog">
                        <Icon name="chevron-left" className="h-5 w-5" />
                    </button>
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

            <div className="min-h-0 flex-1 overflow-y-auto">
                {empty ? (
                    <div className="flex h-full min-h-[10rem] flex-col items-center justify-center p-8 text-center text-sm text-slate-400">
                        <Icon name="cart" className="mb-2 h-10 w-10 text-slate-200" />
                        Belum ada item.
                        <span className="mt-1 text-xs">Pilih layanan / produk dari katalog.</span>
                    </div>
                ) : (
                    <ul className="divide-y divide-slate-100">
                        {totals.lines.map((line, i) => (
                            <CartLine key={line.key} line={line} dispatch={dispatch} serverError={lineError(i)} />
                        ))}
                    </ul>
                )}
            </div>

            <div className="space-y-2 border-t border-slate-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <div className="flex items-end justify-between">
                    <span>
                        <span className="block font-semibold text-slate-700">Total</span>
                        {!empty && <span className="text-xs text-slate-400">Pelanggan, kapster &amp; diskon diisi saat bayar</span>}
                    </span>
                    <span className="whitespace-nowrap text-2xl font-bold tabular-nums text-slate-900">{formatRupiah(totals.total)}</span>
                </div>

                <button
                    type="button"
                    disabled={empty}
                    onClick={onPay}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3.5 text-lg font-bold text-slate-900 shadow-sm transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
                    title="Bayar (F2)"
                >
                    Bayar <kbd className="hidden rounded bg-amber-300/60 px-1.5 text-xs font-semibold sm:inline">F2</kbd>
                </button>
                {(entries.length > 0 || openingUnsent) && (
                    <button
                        type="button"
                        onClick={onSync}
                        className={cx(
                            'flex w-full items-center justify-center gap-2 rounded-lg border py-2 text-sm font-medium',
                            failed ? 'border-red-200 bg-red-50 text-red-700' : unsent || openingUnsent ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 text-slate-500 hover:bg-slate-50',
                        )}
                    >
                        <Icon name="sync" className={cx('h-4 w-4', offline.syncing && 'animate-spin')} />
                        {failed ? `${failed} transaksi ditolak server` : unsent ? `${unsent} transaksi belum terkirim` : openingUnsent ? 'Kas belum terkirim' : 'Transaksi offline'}
                    </button>
                )}
            </div>
        </aside>
    );
}

/** Bilah bawah di HP: ringkasan keranjang (ketuk untuk membukanya) dan transaksi yang belum terkirim. */
export function CartBar({ totals, offline, onOpen, onSync, className }) {
    return (
        <div className={cx('flex shrink-0 gap-2 border-t border-slate-200 bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]', className)}>
            {offline.unsent > 0 && (
                <button
                    type="button"
                    onClick={onSync}
                    aria-label={`${offline.unsent} transaksi belum terkirim`}
                    className={cx('flex items-center gap-1.5 rounded-xl px-3 font-bold tabular-nums', offline.failed ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800')}
                >
                    <Icon name="sync" className={cx('h-5 w-5', offline.syncing && 'animate-spin')} /> {offline.unsent}
                </button>
            )}
            <button
                type="button"
                onClick={onOpen}
                className={cx(
                    'flex min-w-0 flex-1 items-center gap-3 rounded-xl px-4 py-3.5 font-bold',
                    totals.count ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-500',
                )}
            >
                <Icon name="cart" className="h-5 w-5" />
                <span className="flex-1 text-left">{totals.count ? `${totals.count} item` : 'Keranjang kosong'}</span>
                {totals.count > 0 && <span className="tabular-nums">{formatRupiah(totals.total)}</span>}
                <Icon name="chevron-right" className="h-5 w-5" />
            </button>
        </div>
    );
}
