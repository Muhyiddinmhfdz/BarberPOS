import { useState } from 'react';
import { applyUpdate, useInstallPrompt, useUpdateReady } from '../lib/pwa';
import Icon from './Icon';
import Modal from './Modal';

/** Pemberitahuan versi baru. Tidak memuat ulang sendiri supaya kasir tidak terputus di tengah transaksi. */
export function UpdateBanner() {
    const ready = useUpdateReady();
    const [later, setLater] = useState(false);
    if (!ready || later) return null;

    return (
        <div role="status" className="flex shrink-0 items-center justify-center gap-4 bg-sky-600 px-4 py-2 text-sm text-white print:hidden">
            <span>Versi baru tersedia.</span>
            <button type="button" onClick={applyUpdate} className="rounded-md bg-white px-3 py-1 font-semibold text-sky-700">
                Perbarui
            </button>
            <button type="button" onClick={() => setLater(true)} className="text-sky-100 hover:text-white">
                Nanti
            </button>
        </div>
    );
}

/** Tombol "Install aplikasi"; hanya tampil jika browser mendukung dan aplikasi belum terpasang. */
export function InstallButton({ className }) {
    const { canInstall, showIosHint, install } = useInstallPrompt();
    const [hint, setHint] = useState(false);
    if (!canInstall && !showIosHint) return null;

    return (
        <>
            <button type="button" onClick={() => (canInstall ? install() : setHint(true))} className={className}>
                <Icon name="download" className="h-4 w-4" /> Install aplikasi
            </button>
            <Modal show={hint} onClose={() => setHint(false)} maxWidth="max-w-sm">
                <div className="p-6 text-sm text-slate-600">
                    <h2 className="text-lg font-semibold text-slate-900">Install di iPhone / iPad</h2>
                    <ol className="mt-3 list-decimal space-y-2 pl-5">
                        <li>
                            Buka halaman ini di <b>Safari</b>.
                        </li>
                        <li>
                            Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas).
                        </li>
                        <li>
                            Pilih <b>Tambah ke Layar Utama</b>.
                        </li>
                    </ol>
                    <button type="button" onClick={() => setHint(false)} className="mt-5 w-full rounded-lg bg-slate-900 py-2.5 font-semibold text-white">
                        Mengerti
                    </button>
                </div>
            </Modal>
        </>
    );
}
