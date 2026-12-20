import { Head } from '@inertiajs/react';
import PosApp from '../../features/pos/PosApp';

/**
 * Layar POS penuh (tanpa sidebar). Logika POS ada di features/pos
 * dan mengambil data lewat API agar nanti bisa berjalan offline.
 */
export default function Index() {
    const config = {
        bootstrapUrl: route('pos.api.bootstrap'),
        dashboardUrl: route('dashboard'),
        selectOutletUrl: route('outlets.select'),
        loginUrl: route('login'),
    };

    return (
        <div className="h-full bg-slate-100">
            <Head title="POS" />
            <PosApp config={config} />
        </div>
    );
}
