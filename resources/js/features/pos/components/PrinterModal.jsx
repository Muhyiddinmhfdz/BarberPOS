import Icon from '../../../components/Icon';
import Modal from '../../../components/Modal';
import { cx } from '../../../components/ui';

const AUTO = [
    { value: 'bluetooth', label: 'Cetak otomatis ke printer Bluetooth', hint: 'Struk langsung keluar setelah pembayaran selesai.' },
    { value: 'browser', label: 'Buka tampilan cetak browser', hint: 'Untuk printer USB / PDF. Kasir menekan Cetak di dialog browser.' },
    { value: 'off', label: 'Jangan cetak otomatis', hint: 'Kasir menekan tombol Cetak di struk jika perlu.' },
];

const STATUS = {
    connected: { label: 'Terhubung', dot: 'bg-emerald-500', text: 'text-emerald-700' },
    printing: { label: 'Mencetak…', dot: 'bg-amber-500 animate-pulse', text: 'text-amber-700' },
    connecting: { label: 'Menghubungkan…', dot: 'bg-amber-500 animate-pulse', text: 'text-amber-700' },
    disconnected: { label: 'Belum terhubung', dot: 'bg-slate-300', text: 'text-slate-500' },
};

/** Pengaturan printer struk untuk perangkat ini. */
export default function PrinterModal({ show, onClose, printer, outletName }) {
    const { supported, unsupportedReason, settings, save, status, connected, error } = printer;
    const s = STATUS[status] ?? STATUS.disconnected;
    const busy = status === 'connecting' || status === 'printing';

    return (
        <Modal show={show} onClose={onClose} maxWidth="max-w-lg">
            <div className="flex max-h-[90dvh] flex-col">
                <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-3.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                        <Icon name="printer" className="h-5 w-5" />
                    </span>
                    <div className="flex-1">
                        <h2 className="font-semibold text-slate-900">Printer Struk</h2>
                        <p className="text-xs text-slate-500">Pengaturan ini hanya untuk perangkat ini.</p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                        <Icon name="x" className="h-5 w-5" />
                    </button>
                </div>

                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
                    <section>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Printer Bluetooth</h3>
                        {supported ? (
                            <div className="mt-2 rounded-xl ring-1 ring-slate-200">
                                <div className="flex items-center gap-3 p-4">
                                    <span className={cx('h-2.5 w-2.5 shrink-0 rounded-full', s.dot)} />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-medium text-slate-900">{settings.deviceName ?? 'Belum ada printer dipilih'}</p>
                                        <p className={cx('text-xs', s.text)}>{settings.deviceName ? s.label : 'Nyalakan printer, lalu klik Hubungkan.'}</p>
                                    </div>
                                    {connected ? (
                                        <button
                                            type="button"
                                            onClick={printer.disconnect}
                                            disabled={busy}
                                            className="rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-red-50 hover:text-red-600"
                                        >
                                            Putuskan
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={printer.connect}
                                            disabled={busy}
                                            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                                        >
                                            {settings.deviceName ? 'Hubungkan ulang' : 'Hubungkan'}
                                        </button>
                                    )}
                                </div>
                                {connected && (
                                    <div className="border-t border-slate-100 px-4 py-2.5">
                                        <button
                                            type="button"
                                            onClick={() => printer.printTest(outletName)}
                                            disabled={busy}
                                            className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-700 hover:underline disabled:opacity-50"
                                        >
                                            <Icon name="printer" className="h-4 w-4" /> Cetak halaman tes
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <p className="mt-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">{unsupportedReason}</p>
                        )}
                        {error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
                    </section>

                    <section>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Lebar kertas</h3>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                            {[58, 80].map((p) => (
                                <button
                                    key={p}
                                    type="button"
                                    onClick={() => save({ paper: p })}
                                    className={cx(
                                        'rounded-lg border px-3 py-2.5 text-sm font-semibold transition',
                                        settings.paper === p
                                            ? 'border-amber-400 bg-amber-50 text-slate-900 ring-1 ring-amber-300'
                                            : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                                    )}
                                >
                                    {p} mm <span className="font-normal text-slate-500">({p === 80 ? 48 : 32} huruf)</span>
                                </button>
                            ))}
                        </div>
                    </section>

                    <section>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Setelah pembayaran selesai</h3>
                        <div className="mt-2 space-y-2">
                            {AUTO.filter((o) => supported || o.value !== 'bluetooth').map((o) => (
                                <label
                                    key={o.value}
                                    className={cx(
                                        'flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition',
                                        settings.autoPrint === o.value ? 'border-amber-400 bg-amber-50/60' : 'border-slate-200 hover:bg-slate-50',
                                    )}
                                >
                                    <input
                                        type="radio"
                                        name="autoPrint"
                                        checked={settings.autoPrint === o.value}
                                        onChange={() => save({ autoPrint: o.value })}
                                        className="mt-0.5 text-amber-500 focus:ring-amber-500"
                                    />
                                    <span>
                                        <span className="block text-sm font-medium text-slate-900">{o.label}</span>
                                        <span className="block text-xs text-slate-500">{o.hint}</span>
                                    </span>
                                </label>
                            ))}
                        </div>
                    </section>

                    <p className="text-xs leading-relaxed text-slate-400">
                        Printer thermal Bluetooth (BLE) 58/80 mm. Pertama kali, printer dipilih dari daftar perangkat di sekitar. Di Android aktifkan Bluetooth & Lokasi.
                        iPhone/iPad belum didukung browser; gunakan pilihan tampilan cetak browser.
                    </p>
                </div>
            </div>
        </Modal>
    );
}

/** Tombol printer di bar atas POS, dengan titik status. */
export function PrinterButton({ printer, onClick }) {
    const s = STATUS[printer.status] ?? STATUS.disconnected;
    return (
        <button
            type="button"
            onClick={onClick}
            title={`Printer: ${printer.settings.deviceName ?? 'belum dipilih'} (${s.label})`}
            aria-label="Printer struk"
            className="relative inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
        >
            <Icon name="printer" className="h-4 w-4" />
            <span className="hidden lg:inline">Printer</span>
            <span className={cx('absolute right-1.5 top-2 h-2 w-2 rounded-full ring-2 ring-slate-900', s.dot)} />
        </button>
    );
}
