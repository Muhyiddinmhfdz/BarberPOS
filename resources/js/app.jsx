/**
 * Entry point aplikasi (Laravel + Inertia + React).
 *
 * Laravel mengirim nama halaman + props (Inertia::render('Dashboard', [...])),
 * lalu Inertia memuat file resources/js/pages/Dashboard.jsx dan merendernya.
 * Navigasi berikutnya tidak me-reload halaman penuh: hanya props baru yang diambil.
 */
import '../css/app.css';

import { createInertiaApp, router } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { toast } from './components/Toast';
import { outletHeader, setPageOutlet } from './lib/pageOutlet';
import { startPwa } from './lib/pwa';

const appName = import.meta.env.VITE_APP_NAME || 'Barber POS';

startPwa();

createInertiaApp({
    title: (title) => (title ? `${title} · ${appName}` : appName),
    resolve: (name) => resolvePageComponent(`./pages/${name}.jsx`, import.meta.glob('./pages/**/*.jsx')),
    setup({ el, App, props }) {
        setPageOutlet(props.initialPage.props.outlet?.id);
        createRoot(el).render(
            <StrictMode>
                <App {...props} />
            </StrictMode>,
        );
    },
    progress: { color: '#f59e0b' },
});

// Outlet yang tampil di tab ini ikut dikirim di setiap perubahan data (cegah salah outlet saat membuka dua tab).
['navigate', 'success'].forEach((name) => router.on(name, (event) => setPageOutlet(event.detail.page.props.outlet?.id)));
router.on('before', (event) => {
    Object.assign(event.detail.visit.headers, outletHeader());
});

// Pindah halaman / filter tabel gagal karena koneksi putus: tampilkan pesan, jangan crash.
router.on('networkError', (event) => {
    event.preventDefault();
    toast.error('Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.');
});
