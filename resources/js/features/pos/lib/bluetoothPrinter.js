/**
 * Printer thermal Bluetooth (BLE) lewat Web Bluetooth.
 *
 * - Didukung Google Chrome / Edge di Android, Windows, macOS, ChromeOS. Tidak didukung di iPhone/iPad (Safari).
 * - Halaman harus aman: HTTPS, atau localhost / 127.0.0.1 saat development.
 * - Memilih printer pertama kali wajib lewat klik (aturan browser). Setelah itu bisa mencetak otomatis.
 */

// Service yang umum dipakai printer thermal BLE murah (58/80 mm). Browser hanya mengizinkan
// akses ke service yang disebut di sini.
export const PRINTER_SERVICES = [
    '000018f0-0000-1000-8000-00805f9b34fb', // umum (char 2af1)
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // banyak printer "MTP" / "PT-210"
    '49535343-fe7d-4ae5-8fa9-9fafd205e455', // modul ISSC / Microchip
    '0000ff00-0000-1000-8000-00805f9b34fb',
    '0000ffe0-0000-1000-8000-00805f9b34fb',
    '0000fee7-0000-1000-8000-00805f9b34fb',
    '0000ae30-0000-1000-8000-00805f9b34fb',
];

const CHUNK = 100; // byte per kirim; aman untuk MTU kecil
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let device = null;
let characteristic = null;
let onDisconnect = () => {};

export const isSupported = () => typeof navigator !== 'undefined' && !!navigator.bluetooth && window.isSecureContext;

export const canRemember = () => isSupported() && typeof navigator.bluetooth.getDevices === 'function';

export const currentDevice = () => device;

export function setDisconnectHandler(fn) {
    onDisconnect = fn ?? (() => {});
}

function handleDisconnect() {
    characteristic = null;
    onDisconnect();
}

async function findWritable(server) {
    let services = [];
    try {
        services = await server.getPrimaryServices();
    } catch {
        for (const uuid of PRINTER_SERVICES) {
            try {
                services.push(await server.getPrimaryService(uuid));
            } catch {
                // service ini tidak ada di printer
            }
        }
    }

    for (const service of services) {
        try {
            const chars = await service.getCharacteristics();
            const writable = chars.find((c) => c.properties.writeWithoutResponse) ?? chars.find((c) => c.properties.write);
            if (writable) return writable;
        } catch {
            // lanjut ke service berikutnya
        }
    }
    return null;
}

async function attach(dev) {
    if (device && device !== dev) device.removeEventListener('gattserverdisconnected', handleDisconnect);
    device = dev;
    device.addEventListener('gattserverdisconnected', handleDisconnect);
    const server = device.gatt.connected ? device.gatt : await device.gatt.connect();
    characteristic = await findWritable(server);
    if (!characteristic) {
        device.gatt.disconnect();
        throw new Error('Perangkat ini bukan printer thermal yang didukung (tidak ada jalur cetak BLE).');
    }
    return device;
}

/** Pilih printer (harus dipanggil dari klik pengguna). */
export async function choosePrinter() {
    if (!isSupported()) throw new Error(unsupportedReason());
    const dev = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: PRINTER_SERVICES });
    return attach(dev);
}

/** Sambung ulang ke printer yang pernah dipilih (tanpa dialog), jika browser mendukung. */
export async function reconnect(deviceId) {
    if (!canRemember() || !deviceId) return null;
    const devices = await navigator.bluetooth.getDevices();
    const dev = devices.find((d) => d.id === deviceId);
    return dev ? attach(dev) : null;
}

export function disconnect() {
    if (device?.gatt.connected) device.gatt.disconnect();
    device = null;
    characteristic = null;
}

export const isConnected = () => !!(device?.gatt.connected && characteristic);

/** Kirim byte ESC/POS ke printer, dipotong kecil-kecil. */
export async function write(bytes) {
    if (!device) throw new Error('Printer belum dipilih.');
    if (!isConnected()) await attach(device);

    for (let i = 0; i < bytes.length; i += CHUNK) {
        const part = bytes.slice(i, i + CHUNK);
        if (characteristic.properties.writeWithoutResponse && characteristic.writeValueWithoutResponse) {
            await characteristic.writeValueWithoutResponse(part);
            await sleep(20); // beri waktu buffer printer
        } else if (characteristic.writeValueWithResponse) {
            await characteristic.writeValueWithResponse(part);
        } else {
            await characteristic.writeValue(part);
        }
    }
}

export function unsupportedReason() {
    if (typeof navigator === 'undefined' || !navigator.bluetooth) {
        return 'Browser ini belum mendukung printer Bluetooth. Gunakan Google Chrome di Android atau laptop (iPhone/iPad belum bisa).';
    }
    if (!window.isSecureContext) return 'Printer Bluetooth hanya bisa dipakai jika aplikasi dibuka lewat HTTPS.';
    return null;
}

/** Pesan ramah untuk error Web Bluetooth. */
export function friendlyError(e) {
    if (e?.name === 'NotFoundError') return null; // pengguna menutup dialog pilih printer
    if (e?.name === 'SecurityError') return 'Browser menolak akses Bluetooth. Klik tombol hubungkan lagi.';
    if (e?.name === 'NetworkError') return 'Printer tidak terjangkau. Pastikan printer menyala, dekat, dan tidak sedang terhubung ke HP lain.';
    if (e?.name === 'NotSupportedError') return 'Printer ini tidak mendukung pencetakan lewat Bluetooth Low Energy.';
    return e?.message || 'Gagal terhubung ke printer.';
}
