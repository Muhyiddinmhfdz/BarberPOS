import { useCallback, useEffect, useRef, useState } from 'react';
import * as bt from '../lib/bluetoothPrinter';
import { receiptBytes, testBytes } from '../lib/escpos';

const KEY = 'barberpos.printer';

/**
 * autoPrint setelah pembayaran:
 *  - 'bluetooth': langsung cetak ke printer Bluetooth (jika terhubung)
 *  - 'browser'  : buka dialog cetak browser
 *  - 'off'      : tidak otomatis, kasir menekan tombol Cetak sendiri
 */
const DEFAULTS = { deviceId: null, deviceName: null, paper: 58, autoPrint: 'bluetooth' };

function load() {
    try {
        return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
    } catch {
        return DEFAULTS;
    }
}

/** Status & aksi printer Bluetooth untuk layar POS. Pengaturan disimpan per perangkat. */
export function usePrinter() {
    const [settings, setSettings] = useState(load);
    const [status, setStatus] = useState(bt.isConnected() ? 'connected' : 'disconnected'); // disconnected | connecting | connected | printing
    const [error, setError] = useState(null);
    const settingsRef = useRef(settings);
    settingsRef.current = settings;

    const save = useCallback((changes) => {
        setSettings((s) => {
            const next = { ...s, ...changes };
            try {
                localStorage.setItem(KEY, JSON.stringify(next));
            } catch {
                // penyimpanan diblokir: pengaturan hanya berlaku sampai halaman ditutup
            }
            return next;
        });
    }, []);

    useEffect(() => {
        bt.setDisconnectHandler(() => setStatus((s) => (s === 'connecting' ? s : 'disconnected')));
        return () => bt.setDisconnectHandler(null);
    }, []);

    // Sambung ulang otomatis ke printer yang pernah dipilih (jika browser mendukung).
    useEffect(() => {
        if (bt.isConnected() || !settings.deviceId || !bt.canRemember()) return;
        let cancelled = false;
        setStatus('connecting');
        bt.reconnect(settings.deviceId)
            .then((dev) => !cancelled && setStatus(dev ? 'connected' : 'disconnected'))
            .catch(() => !cancelled && setStatus('disconnected'));
        return () => {
            cancelled = true;
        };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const connect = useCallback(async () => {
        setError(null);
        setStatus('connecting');
        try {
            const dev = await bt.choosePrinter();
            save({ deviceId: dev.id, deviceName: dev.name || 'Printer Bluetooth' });
            setStatus('connected');
            return true;
        } catch (e) {
            setStatus(bt.isConnected() ? 'connected' : 'disconnected');
            setError(bt.friendlyError(e));
            return false;
        }
    }, [save]);

    const disconnect = useCallback(() => {
        bt.disconnect();
        save({ deviceId: null, deviceName: null });
        setStatus('disconnected');
        setError(null);
    }, [save]);

    const send = useCallback(async (bytes) => {
        setError(null);
        setStatus('printing');
        try {
            await bt.write(bytes);
            setStatus('connected');
            return true;
        } catch (e) {
            setStatus(bt.isConnected() ? 'connected' : 'disconnected');
            setError(bt.friendlyError(e) ?? 'Gagal mencetak.');
            return false;
        }
    }, []);

    /** Cetak struk. Jika belum terhubung, minta pilih printer dulu (harus dari klik). */
    const printReceipt = useCallback(
        async (receipt, { connectIfNeeded = false, reprint = false } = {}) => {
            if (!bt.isConnected() && !bt.currentDevice()) {
                if (!connectIfNeeded || !(await connect())) return false;
            }
            return send(receiptBytes(receipt, { paper: settingsRef.current.paper, reprint }));
        },
        [connect, send],
    );

    const printTest = useCallback((outlet) => send(testBytes({ paper: settingsRef.current.paper, outlet })), [send]);

    return {
        supported: bt.isSupported(),
        unsupportedReason: bt.unsupportedReason(),
        settings,
        save,
        status,
        connected: status === 'connected' || status === 'printing',
        error,
        connect,
        disconnect,
        printReceipt,
        printTest,
    };
}
