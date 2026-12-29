import { Head, usePage } from '@inertiajs/react';
import { Toaster } from '../../components/Toast';
import PosApp from '../../features/pos/PosApp';

/**
 * Layar POS penuh (tanpa sidebar). Logika POS ada di features/pos
 * dan tetap berjalan saat offline (lihat features/offline).
 * Halaman ini disimpan service worker, jadi props bisa berasal dari kunjungan terakhir.
 */
export default function Index() {
    const { can } = usePage().props;
    const config = {
        bootstrapUrl: route('pos.api.bootstrap'),
        dashboardUrl: route('dashboard'),
        selectOutletUrl: route('outlets.select'),
        loginUrl: route('login'),
        customersUrl: route('pos.api.customers'),
        openCashUrl: route('cash.open'),
        transactionsUrl: route('pos.api.transactions.store'),
        canCreateCustomer: Boolean(can.customers),
        canRemoveRejected: Boolean(can['transactions.void']),
        links: {
            services: can.services ? route('services.index') : null,
            products: can.products ? route('products.index') : null,
            cash: can.cash ? route('cash.index') : null,
        },
    };

    return (
        <div className="h-dvh bg-slate-100">
            <Head title="POS" />
            <PosApp config={config} />
            <Toaster />
        </div>
    );
}
