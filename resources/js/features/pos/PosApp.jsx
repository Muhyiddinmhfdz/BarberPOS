import { useCallback, useEffect, useMemo, useState } from 'react';
import { UpdateBanner } from '../../components/PwaPrompts';
import { toast } from '../../components/Toast';
import { markOffline } from '../../lib/connection';
import OpenCashModal from '../cash/OpenCashModal';
import { openCashOffline, removeCashOpening } from '../offline/cashOpening';
import { offlineBlock, saveOfflineSale } from '../offline/sale';
import { isUnreachable, postCashOpening, postSale } from '../offline/sync';
import { isUnsent } from '../offline/queue';
import { useAutoSync } from '../offline/useAutoSync';
import CartPanel, { CartBar } from './components/CartPanel';
import CatalogPanel from './components/CatalogPanel';
import PaymentModal from './components/PaymentModal';
import PrinterModal from './components/PrinterModal';
import ReceiptModal from './components/ReceiptModal';
import SyncModal from './components/SyncModal';
import TopBar from './components/TopBar';
import { useBootstrap } from './hooks/useBootstrap';
import { cx } from '../../components/ui';
import { useCart } from './hooks/useCart';
import { usePrinter } from './hooks/usePrinter';
import { computeTotals, emptyDiscounts, newUuid, toPayload } from './lib/cart';

const REFRESH_EVERY = 5 * 60 * 1000;

export default function PosApp({ config }) {
    const { status, data, error, reload, refresh } = useBootstrap(config.bootstrapUrl, config.customersUrl);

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

    return <Register key={data.outlet.id} data={data} config={config} reload={reload} refresh={refresh} reloading={status === 'loading'} />;
}

/** Stok dari server dikurangi produk yang sudah terjual di perangkat ini tetapi belum terkirim. */
function withoutUnsentStock(data, entries) {
    const sold = {};
    entries.filter(isUnsent).forEach((e) => e.payload.items.filter((i) => i.type === 'product').forEach((i) => (sold[i.id] = (sold[i.id] ?? 0) + i.quantity)));
    if (!Object.keys(sold).length) return data;

    const products = data.catalog.products.map((p) => {
        const stock = p.stock - (sold[p.id] ?? 0);
        return { ...p, stock, stock_status: stock <= 0 ? 'out' : p.stock_status };
    });
    return { ...data, catalog: { ...data.catalog, products } };
}

/** Layar kasir: katalog + keranjang + pembayaran. */
function Register({ data: serverData, config, reload, refresh, reloading }) {
    const urls = useMemo(() => ({ transactions: config.transactionsUrl, bootstrap: config.bootstrapUrl, cash: config.openCashUrl }), [config.transactionsUrl, config.bootstrapUrl, config.openCashUrl]);
    const offline = useAutoSync({ outletId: serverData.outlet.id, urls, onSent: refresh });
    const { online } = offline;

    // POS dibuka dari data tersimpan: ambil katalog & stok terbaru begitu server terjangkau.
    useEffect(() => {
        if (online && serverData.cached) reload();
    }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

    // Status kas yang sudah diketahui sebelum data server berikutnya datang (baru dibuka di sini / ditolak server).
    const [cashNow, setCashNow] = useState(null);
    useEffect(() => setCashNow(null), [serverData]);

    const data = useMemo(() => {
        const current = withoutUnsentStock(serverData, offline.entries);
        if (cashNow) return { ...current, cash_session: cashNow };
        // Kas yang dibuka di perangkat ini berlaku sampai status kas dari server diterima.
        return offline.opening && !(online && offline.opening.error) ? { ...current, cash_session: { open: true, opened_at: offline.opening.opened_at } } : current;
    }, [serverData, cashNow, online, offline.opening, JSON.stringify(offline.entries.map((e) => [e.uuid, e.status]))]); // eslint-disable-line react-hooks/exhaustive-deps
    const [cart, dispatch] = useCart(data.outlet.id, data.catalog);
    const totals = useMemo(() => computeTotals(cart), [cart]);
    // Diskon dipilih di modal Bayar dari master diskon.
    const [discounts, setDiscounts] = useState(emptyDiscounts);
    const payTotals = useMemo(() => computeTotals(cart, data.catalog.discounts ?? [], discounts), [cart, data.catalog.discounts, discounts]);
    const [paying, setPaying] = useState(false);
    const [checkout, setCheckout] = useState({ uuid: null, processing: false, error: null, errors: {} });
    const [notice, setNotice] = useState(null); // pesan yang harus dibaca kasir sebelum lanjut
    const [receipt, setReceipt] = useState(null);
    const printer = usePrinter();
    const [printerOpen, setPrinterOpen] = useState(false);
    const [cashOpen, setCashOpen] = useState(false);
    const [syncOpen, setSyncOpen] = useState(false);
    const [oldReceipt, setOldReceipt] = useState(null);
    const [cartOpen, setCartOpen] = useState(false); // HP: keranjang satu layar penuh

    // POS bisa terbuka seharian: harga, stok & status kas dari perangkat lain ikut diperbarui (bukan di tengah pembayaran).
    useEffect(() => {
        if (!online || paying) return;
        const id = setInterval(() => document.visibilityState === 'visible' && refresh(), REFRESH_EVERY);
        return () => clearInterval(id);
    }, [online, paying, refresh]);

    const canPay = cart.lines.length > 0;

    // Wajib isi modal awal dulu. Data tersimpan yang sedang diperbarui belum tentu benar, jadi tunggu data server.
    const cashRequired = Boolean(data.rules?.require_cash_session && !data.cash_session?.open);
    const askCash = cashRequired && !(online && serverData.cached) && !paying && !receipt;

    const openCash = async (form) => {
        if (online) {
            try {
                const res = await postCashOpening(urls, form, { timeout: 12000 });
                setCashNow({ open: true, opened_at: res.data.opened_at });
                setCashOpen(false);
                toast.success(res.message);
                // Pembukaan offline yang dulu ditolak server sudah digantikan oleh kas ini.
                if (offline.opening?.error) await removeCashOpening(data.outlet.id);
                refresh();
                return;
            } catch (e) {
                if (e.status === 401) return (window.location.href = config.loginUrl);
                if (e.status === 409 && e.payload?.redirect) return (window.location.href = e.payload.redirect);
                if (e.status === 409) refresh(); // sudah dibuka dari perangkat lain: ambil status terbaru
                if (!isUnreachable(e)) throw e;
                markOffline();
            }
        }
        await openCashOffline(data, form);
        setCashNow(null);
        setCashOpen(false);
        toast.success('Kas dibuka di perangkat ini, dikirim otomatis saat online.');
    };

    // Keranjang dikosongkan: pilihan diskon ikut direset.
    useEffect(() => {
        if (cart.lines.length > 0) return;
        setDiscounts(emptyDiscounts());
        setCartOpen(false);
    }, [cart.lines.length]);
    const openPayment = useCallback(() => {
        if (cashRequired) return setCashOpen(true);
        if (!canPay) return;
        // UUID dibuat sekali per keranjang: kalau koneksi putus lalu dikirim ulang, server tidak membuat transaksi dobel.
        setCheckout((c) => ({ ...c, uuid: c.uuid ?? newUuid(), error: null, errors: {} }));
        setPaying(true);
    }, [canPay, cashRequired]);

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

        const payload = toPayload(cart, payTotals, checkout.uuid, payments);
        const finish = (saved, message) => {
            setPaying(false);
            setReceipt(saved);
            setCheckout({ uuid: null, processing: false, error: null, errors: {} });
            dispatch({ type: 'clear' });
            toast.success(message);
        };

        if (online) {
            try {
                // Kas yang dibuka offline harus sampai dulu, kalau tidak server menganggap kas belum dibuka.
                if (offline.openingUnsent) await offline.sync();
                const res = await postSale(urls, payload, { timeout: 12000 });
                finish(res.data, res.message);
                refresh(); // stok berkurang
                return;
            } catch (e) {
                // Server tidak terjangkau: simpan di perangkat dengan uuid yang sama, jadi tidak dobel
                // walau sebenarnya server sempat menyimpannya.
                if (!isUnreachable(e)) return payFailed(e);
                markOffline();
            }
        }

        try {
            const block = offlineBlock(data, payTotals);
            if (block) return setCheckout((c) => ({ ...c, processing: false, error: block }));
            const saved = await saveOfflineSale({ data, payload, totals: { ...payTotals, customer: cart.customer }, payments, barberId: cart.barber_id });
            finish(saved, `Transaksi ${saved.number} tersimpan di perangkat.`);
        } catch (e) {
            console.error(e);
            setCheckout((c) => ({ ...c, processing: false, error: 'Transaksi gagal disimpan di perangkat. Keranjang tidak berubah, silakan coba lagi.' }));
        }
    };

    const payFailed = (e) => {
        if (e.status === 401) return (window.location.href = config.loginUrl);
        if (e.status === 409 && e.payload?.redirect) return (window.location.href = e.payload.redirect);

        const firstError = Object.values(e.errors ?? {})[0];

        // Percobaan sebelumnya ternyata tersimpan, lalu keranjang diubah: sisanya harus jadi transaksi baru.
        if (e.errors?.uuid) {
            setCheckout({ uuid: null, processing: false, error: null, errors: {} });
            setPaying(false);
            setCartOpen(true);
            setNotice(e.errors.uuid);
            refresh();
            return;
        }

        // Kas ditutup dari perangkat lain: minta modal awal dulu, keranjang tetap.
        if (e.errors?.cash_session) {
            setCheckout((c) => ({ ...c, processing: false, error: null, errors: {} }));
            setPaying(false);
            setCashNow({ open: false });
            return toast.error(firstError);
        }

        // Pelanggan, kapster & diskon diperbaiki di modal; masalah item (nonaktif, jumlah) di keranjang.
        const itemProblem = Object.keys(e.errors ?? {}).some((k) => k.startsWith('items') && !k.endsWith('.discount_id') && !k.endsWith('.barber_id'));
        setCheckout((c) => ({ ...c, processing: false, error: firstError ?? e.message, errors: e.errors ?? {} }));

        // Masalah di keranjang (item nonaktif, dll): tutup dialog supaya kasir bisa memperbaiki.
        if (itemProblem) {
            setPaying(false);
            setCartOpen(true);
            toast.error(firstError);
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

            <UpdateBanner />
            {!online && (
                <div role="status" className="bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900 sm:text-sm">
                    Sedang offline. Transaksi tetap bisa diproses dan dikirim otomatis saat online.
                </div>
            )}

            {notice && (
                <div role="alert" className="flex items-start gap-3 bg-red-50 px-4 py-2 text-sm text-red-800">
                    <p className="flex-1">{notice}</p>
                    <button type="button" onClick={() => setNotice(null)} className="shrink-0 font-semibold underline">
                        Mengerti
                    </button>
                </div>
            )}

            {data.cash_session && !data.cash_session.open && (
                <div className={cx('px-4 py-2 text-center text-sm', data.rules?.require_cash_session ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600')}>
                    {data.rules?.require_cash_session ? 'Kas belum dibuka. Pembayaran tidak bisa diproses sebelum kas dibuka.' : 'Kas laci belum dibuka hari ini.'}{' '}
                    {config.links?.cash && (
                        <button type="button" onClick={() => setCashOpen(true)} className="font-semibold underline">
                            Buka kas
                        </button>
                    )}
                </div>
            )}

            <main className="flex min-h-0 flex-1 md:gap-3 md:p-3 md:pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:gap-4 lg:p-4">
                <CatalogPanel catalog={data.catalog} cartLines={cart.lines} onAdd={(item, kind) => dispatch({ type: 'add', item, kind })} links={config.links} className={cx('md:flex', cartOpen ? 'hidden' : 'flex')} />
                <CartPanel
                    cart={cart}
                    totals={totals}
                    dispatch={dispatch}
                    offline={offline}
                    errors={paying ? {} : checkout.errors}
                    onPay={openPayment}
                    onSync={() => setSyncOpen(true)}
                    onBack={() => setCartOpen(false)}
                    className={cx('md:flex', cartOpen ? 'flex' : 'hidden')}
                />
            </main>
            {!cartOpen && <CartBar totals={totals} offline={offline} onOpen={() => setCartOpen(true)} onSync={() => setSyncOpen(true)} className="md:hidden" />}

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
                online={online}
                notes={cart.notes}
                onNotes={(notes) => dispatch({ type: 'set', changes: { notes } })}
                onClose={() => setPaying(false)}
                onSubmit={pay}
                processing={checkout.processing}
                error={checkout.error}
                errors={checkout.errors}
            />

            <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} printer={printer} />
            <ReceiptModal receipt={oldReceipt} onClose={() => setOldReceipt(null)} printer={printer} reprint />
            <SyncModal show={syncOpen} onClose={() => setSyncOpen(false)} offline={offline} canRemove={config.canRemoveRejected} onReceipt={setOldReceipt} />
            <OpenCashModal
                show={askCash || cashOpen}
                required={cashRequired}
                online={online}
                onClose={() => setCashOpen(false)}
                onSubmit={openCash}
                exit={
                    <a href={config.dashboardUrl} className="text-sm font-medium text-slate-500 hover:text-slate-900">
                        Ke dashboard
                    </a>
                }
            />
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
