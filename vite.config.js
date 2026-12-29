import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';

/** File public yang ikut disimpan untuk mode offline. */
const OFFLINE_STATIC = ['public/offline.html', 'public/icons/icon-192.png'];

/**
 * Buat public/sw.js setelah build: isi daftar file yang dibutuhkan layar POS
 * (halaman lain tidak ikut, karena memang butuh server) dan versi dari isi file tersebut.
 */
function serviceWorker() {
    return {
        name: 'barberpos-service-worker',
        apply: 'build',
        closeBundle() {
            const manifest = JSON.parse(readFileSync('public/build/manifest.json', 'utf8'));
            const files = new Set();
            const visited = new Set();
            const collect = (key) => {
                const chunk = manifest[key];
                if (!chunk || visited.has(key)) return;
                visited.add(key);
                [chunk.file, ...(chunk.css ?? []), ...(chunk.assets ?? [])].forEach((file) => files.add(`/build/${file}`));
                (chunk.imports ?? []).forEach(collect);
            };
            ['resources/css/app.css', 'resources/js/app.jsx', 'resources/js/pages/Pos/Index.jsx'].forEach((entry) => {
                if (!manifest[entry]) throw new Error(`Service worker: ${entry} tidak ada di manifest Vite.`);
                collect(entry);
            });

            const precache = [...files].sort().concat(OFFLINE_STATIC.map((file) => file.replace('public', '')));
            const template = readFileSync('resources/js/sw.js', 'utf8');
            const hash = createHash('sha256').update(template).update(JSON.stringify(precache));
            OFFLINE_STATIC.forEach((file) => hash.update(readFileSync(file)));

            writeFileSync(
                'public/sw.js',
                template.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__PRECACHE__', JSON.stringify(precache)),
            );
        },
    };
}

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.jsx'],
            refresh: true,
        }),
        react(),
        serviceWorker(),
    ],
});
