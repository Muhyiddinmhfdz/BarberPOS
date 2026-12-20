import CartPanel from './components/CartPanel';
import CatalogPanel from './components/CatalogPanel';
import TopBar from './components/TopBar';
import { useBootstrap } from './hooks/useBootstrap';
import { useOnlineStatus } from './hooks/useOnlineStatus';

export default function PosApp({ config }) {
    const online = useOnlineStatus();
    const { status, data, error, reload } = useBootstrap(config.bootstrapUrl);

    if (status === 'loading') {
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

    return (
        <div className="flex h-full flex-col">
            <TopBar data={data} online={online} dashboardUrl={config.dashboardUrl} />

            {!online && (
                <div className="bg-red-50 px-4 py-2 text-center text-sm text-red-700">
                    Mode offline: transaksi akan disimpan di perangkat dan dikirim saat Anda menekan Sync.
                </div>
            )}

            <main className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:flex-row">
                <CatalogPanel outlet={data.outlet} />
                <CartPanel online={online} />
            </main>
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
