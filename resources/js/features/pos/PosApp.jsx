import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from '../../components/Toast';
import { http } from '../../lib/http';
import CartPanel from './components/CartPanel';
import CatalogPanel from './components/CatalogPanel';
import PaymentModal from './components/PaymentModal';
import PrinterModal from './components/PrinterModal';
import ReceiptModal from './components/ReceiptModal';
import TopBar from './components/TopBar';
import { useBootstrap } from './hooks/useBootstrap';
import { cx } from '../../components/ui';
import { useCart } from './hooks/useCart';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePrinter } from './hooks/usePrinter';
import { computeTotals, emptyDiscounts, newUuid, toPayload } from './lib/cart';

export default function PosApp({ config }) {
    const online = useOnlineStatus();
    const { status, data, error, reload } = useBootstrap(config.bootstrapUrl);

    if (status === 'loading' && !data) {
        return <FullScreenMessage title="Memuat POS…" />;
    }

    if (status === 'error') {
        // 401: sesi login habis, 409: outlet belum dipilih -> arahkan ke halaman yang tepat.
        if (error.status === 401) window.location.href = config.loginUrl;
        if (error.status === 409) window.location.href = error.payload.redirect ?? config.selectOutletUrl;

        return (
            <FullScreenMessage title="Gagal memuat POS" description={error.message}>
                <button type="button" onClick={reload} className="mt-4 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white">
                    Coba lagi
                </button>
            </FullScreenMessage>
        );
    }

    return <Register key={data.outlet.id} data={data} config={config} online={online} reload={reload} reloading={status === 'loading'} />;
}

/** Layar kasir: katalog + keranjang + pembayaran. */
function Register({ data, config, online, reload, reloading }) {
    const [cart, dispatch] = useCart(data.outlet.id, data.catalog);
    const totals = useMemo(() => computeTotals(cart), [cart]);
    // Diskon dipilih di modal Bayar dari master diskon.
    const [discounts, setDiscounts] = useState(emptyDiscounts);
    const payTotals = useMemo(() => computeTotals(cart, data.catalog.discounts ?? [], discounts), [cart, data.catalog.discounts, discounts]);
    const [paying, setPaying] = useState(false);
    const [checkout, setCheckout] = useState({ uuid: null, processing: false, error: null, errors: {} });
    const [receipt, setReceipt] = useState(null);
    const printer = usePrinter();
    const [printerOpen, setPrinterOpen] = useState(false);

    const canPay = cart.lines.length > 0 && online;

    // Keranjang dikosongkan: pilihan diskon ikut direset.
    useEffect(() => {
        if (cart.lines.length === 0) setDiscounts(emptyDiscounts());
    }, [cart.lines.length]);
    const openPayment = useCallback(() => {
        if (!canPay) return;
        // UUID dibuat sekali per keranjang: kalau koneksi putus lalu dikirim ulang, server tidak membuat transaksi dobel.
        setCheckout((c) => ({ ...c, uuid: c.uuid ?? newUuid(), error: null, errors: {} }));
        setPaying(true);
    }, [canPay]);

    // F2 = bayar
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'F2' && !paying && !receipt) {
                e.preventDefault();
                openPayment();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [openPayment, paying, receipt]);

    const pay = async (payments) => {
        setCheckout((c) => ({ ...c, processing: true, error: null, errors: {} }));

        try {
            const res = await http.post(config.transactionsUrl, toPayload(cart, payTotals, checkout.uuid, payments));
            setPaying(false);
            setReceipt(res.data);
            setCheckout({ uuid: null, processing: false, error: null, errors: {} });
            dispatch({ type: 'clear' });
            toast.success(res.message);
        } catch (e) {
            if (e.status === 401) return (window.location.href = config.loginUrl);
            if (e.status === 409 && e.payload?.redirect) return (window.location.href = e.payload.redirect);

            const firstError = Object.values(e.errors ?? {})[0];
            // Pelanggan, kapster & diskon diperbaiki di modal; masalah item (nonaktif, jumlah) di keranjang.
            const itemProblem = Object.keys(e.errors ?? {}).some((k) => k.startsWith('items') && !k.endsWith('.discount_id') && !k.endsWith('.barber_id'));
            setCheckout((c) => ({ ...c, processing: false, error: firstError ?? e.message, errors: e.errors ?? {} }));

            // Masalah di keranjang (item nonaktif, dll): tutup dialog supaya kasir bisa memperbaiki.
            if (itemProblem) {
                setPaying(false);
                toast.error(firstError);
            }
        }
    };

    return (
        <div className="flex h-full flex-col">
            <TopBar
                data={data}
                online={online}
                dashboardUrl={config.dashboardUrl}
                onReload={reload}
                reloading={reloading}
                printer={printer}
                onPrinter={() => setPrinterOpen(true)}
            />

            {!online && (
                <div className="bg-red-50 px-4 py-2 text-center text-sm text-red-700">
                    Koneksi terputus. Keranjang tetap tersimpan di perangkat ini; pembayaran bisa dilanjutkan setelah online kembali.
                </div>
            )}

            {data.cash_session && !data.cash_session.open && (
                <div className={cx('px-4 py-2 text-center text-sm', data.rules?.require_cash_session ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600')}>
                    {data.rules?.require_cash_session ? 'Kas belum dibuka. Pembayaran tidak bisa diproses sebelum kas dibuka.' : 'Kas laci belum dibuka hari ini.'}{' '}
                    {config.links?.cash && (
                        <a href={config.links.cash} className="font-semibold underline">
                            Buka kas
                        </a>
                    )}
                </div>
            )}

            <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 lg:flex-row lg:overflow-hidden">
                <CatalogPanel catalog={data.catalog} cartLines={cart.lines} onAdd={(item, kind) => dispatch({ type: 'add', item, kind })} links={config.links} />
                <CartPanel cart={cart} totals={totals} dispatch={dispatch} online={online} errors={paying ? {} : checkout.errors} onPay={openPayment} />
            </main>

            <PaymentModal
                show={paying}
                totals={payTotals}
                discounts={data.catalog.discounts ?? []}
                selected={discounts}
                onDiscounts={setDiscounts}
                customer={cart.customer}
                onCustomer={(customer) => dispatch({ type: 'set', changes: { customer } })}
                barbers={data.catalog.barbers}
                barberId={cart.barber_id}
                onBarber={(barber_id) => dispatch({ type: 'set', changes: { barber_id } })}
                customersUrl={config.customersUrl}
                canCreateCustomer={config.canCreateCustomer}
                methods={data.catalog.payment_methods}
                notes={cart.notes}
                onNotes={(notes) => dispatch({ type: 'set', changes: { notes } })}
                onClose={() => setPaying(false)}
                onSubmit={pay}
                processing={checkout.processing}
                error={checkout.error}
                errors={checkout.errors}
            />

            <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} printer={printer} />
            <PrinterModal show={printerOpen} onClose={() => setPrinterOpen(false)} printer={printer} outletName={data.outlet.name} />
        </div>
    );
}

function FullScreenMessage({ title, description, children }) {
    return (
        <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <p className="text-lg font-semibold text-slate-800">{title}</p>
            {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
            {children}
        </div>
    );
}
