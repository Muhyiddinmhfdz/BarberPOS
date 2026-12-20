/**
 * Entry point aplikasi (Laravel + Inertia + React).
 *
 * Laravel mengirim nama halaman + props (Inertia::render('Dashboard', [...])),
 * lalu Inertia memuat file resources/js/pages/Dashboard.jsx dan merendernya.
 * Navigasi berikutnya tidak me-reload halaman penuh: hanya props baru yang diambil.
 */
import '../css/app.css';

import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const appName = import.meta.env.VITE_APP_NAME || 'Barber POS';

createInertiaApp({
    title: (title) => (title ? `${title} · ${appName}` : appName),
    resolve: (name) => resolvePageComponent(`./pages/${name}.jsx`, import.meta.glob('./pages/**/*.jsx')),
    setup({ el, App, props }) {
        createRoot(el).render(
            <StrictMode>
                <App {...props} />
            </StrictMode>,
        );
    },
    progress: { color: '#f59e0b' },
});
