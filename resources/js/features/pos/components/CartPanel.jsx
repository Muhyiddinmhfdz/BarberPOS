const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

export default function CartPanel({ online }) {
    const pendingSync = 0; // nanti: jumlah transaksi offline di IndexedDB

    return (
        <aside className="flex w-full shrink-0 flex-col rounded-xl bg-white shadow-sm ring-1 ring-slate-200 lg:w-96">
            <div className="border-b border-slate-100 p-4">
                <h2 className="font-semibold text-slate-900">Keranjang</h2>
            </div>

            <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-400">Belum ada item.</div>

            <div className="space-y-3 border-t border-slate-100 p-4">
                <div className="flex items-center justify-between text-lg font-semibold">
                    <span>Total</span>
                    <span className="tabular-nums">{rupiah(0)}</span>
                </div>

                <button type="button" disabled className="w-full rounded-lg bg-amber-400 py-3 font-semibold text-slate-900 disabled:opacity-50">
                    Bayar
                </button>

                <button
                    type="button"
                    disabled={!online || pendingSync === 0}
                    className="w-full rounded-lg border border-slate-200 py-2.5 text-sm font-medium text-slate-700 disabled:opacity-50"
                >
                    Sync ({pendingSync} transaksi tertunda)
                </button>
            </div>
        </aside>
    );
}
