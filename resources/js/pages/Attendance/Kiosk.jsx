import { Head, Link, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon';
import { cx } from '../../components/ui';
import { blinkDetector, bigEnough, detect, loadFaceApi, meters, secureContextOk, snapshot, startCamera, watchLocation } from '../../lib/face';
import { formatLongDate, formatTime } from '../../lib/format';
import { http } from '../../lib/http';
import { sanitize } from '../../lib/sanitize';

const SCAN_TIMEOUT = 15000; // ms tanpa kedip/wajah → batal
const RESULT_MS = 4500; // lama pesan hasil tampil

/** Jam server (yang juga dicatat saat absen), jadi tetap benar walau jam tablet salah. */
function useClock(serverTime) {
    const [offset] = useState(() => Date.parse(serverTime) - Date.now());
    const [now, setNow] = useState(() => new Date(Date.now() + offset));
    useEffect(() => {
        const t = setInterval(() => setNow(new Date(Date.now() + offset)), 1000);
        return () => clearInterval(t);
    }, []);
    return now;
}

function Chip({ ok, warn, icon, children }) {
    return (
        <span
            className={cx(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
                ok ? 'bg-emerald-500/15 text-emerald-300' : warn ? 'bg-amber-500/15 text-amber-300' : 'bg-red-500/15 text-red-300',
            )}
        >
            <Icon name={icon} className="h-3.5 w-3.5" /> {children}
        </span>
    );
}

/**
 * Mode absen di tablet outlet. Kapster pilih Masuk/Pulang → hadap kamera → kedipkan mata →
 * wajah dikenali di tablet, dicocokkan di server, dicatat dengan selfie & lokasi GPS.
 */
export default function Kiosk({ location, enrolled, today: initialToday, serverTime }) {
    const { outlet } = usePage().props;
    const clock = useClock(serverTime);
    const videoRef = useRef(null);
    const faceapiRef = useRef(null);
    const scanRef = useRef(0); // id scan aktif; berubah = scan lama berhenti
    const [ready, setReady] = useState({ models: false, camera: false });
    const [fatal, setFatal] = useState(secureContextOk() ? null : 'Kamera & GPS hanya bisa dipakai lewat HTTPS. Buka aplikasi dengan alamat https:// (atau localhost).');
    const [gps, setGps] = useState(null);
    const [gpsError, setGpsError] = useState(null);
    const [mode, setMode] = useState(null); // 'in' | 'out' saat scan
    const [hint, setHint] = useState('');
    const [result, setResult] = useState(null); // { ok, title, message }
    const [today, setToday] = useState(initialToday);

    // Muat model & kamera & GPS sekali.
    useEffect(() => {
        if (fatal) return;
        let stopCamera = () => {};
        let cancelled = false;
        loadFaceApi()
            .then((api) => !cancelled && ((faceapiRef.current = api), setReady((r) => ({ ...r, models: true }))))
            .catch(() => !cancelled && setFatal('Model pengenal wajah gagal dimuat. Periksa koneksi lalu muat ulang halaman.'));
        startCamera(videoRef.current)
            .then((stop) => (cancelled ? stop() : ((stopCamera = stop), setReady((r) => ({ ...r, camera: true })))))
            .catch((e) => !cancelled && setFatal(e.message));
        const stopGps = watchLocation(
            (p) => (setGps(p), setGpsError(null)),
            (m) => setGpsError(m),
        );
        return () => {
            cancelled = true;
            scanRef.current++;
            stopCamera();
            stopGps();
        };
    }, [fatal]);

    const distance = gps && location.lat !== null ? Math.round(meters(location.lat, location.lng, gps.lat, gps.lng)) : null;
    const inRange = distance !== null && distance <= location.radius + Math.min(gps.accuracy, 50);
    const canScan = ready.models && ready.camera && !fatal && location.lat !== null && gps && inRange && enrolled > 0;

    const finish = useCallback((res) => {
        scanRef.current++;
        setMode(null);
        setHint('');
        setResult(res);
    }, []);

    // Tutup pesan hasil otomatis.
    useEffect(() => {
        if (!result) return;
        const t = setTimeout(() => setResult(null), RESULT_MS);
        return () => clearTimeout(t);
    }, [result]);

    const start = async (m) => {
        if (!canScan || mode) return;
        const id = ++scanRef.current;
        const video = videoRef.current;
        const api = faceapiRef.current;
        const blink = blinkDetector();
        const started = Date.now();
        setResult(null);
        setMode(m);
        setHint('Hadapkan wajah ke kamera…');

        while (scanRef.current === id) {
            if (Date.now() - started > SCAN_TIMEOUT) {
                return finish({ ok: false, title: 'Waktu habis', message: 'Wajah atau kedipan mata tidak terdeteksi. Coba lagi dengan cahaya yang cukup.' });
            }
            let f;
            try {
                f = await detect(api, video);
            } catch {
                return finish({ ok: false, title: 'Gagal membaca kamera', message: 'Coba lagi.' });
            }
            if (scanRef.current !== id) return;
            if (f.count === 0) setHint('Wajah belum terlihat. Hadapkan wajah ke kamera.');
            else if (f.count > 1) setHint('Terlihat lebih dari satu wajah. Absen satu per satu.');
            else if (!bigEnough(f.box, video)) setHint('Mendekat sedikit ke tablet.');
            else {
                setHint('Kedipkan mata pelan-pelan 👀');
                if (blink.update(f.eye)) break;
            }
            await new Promise((r) => setTimeout(r, 60));
        }
        if (scanRef.current !== id) return;

        // Ambil vektor wajah dari frame mata terbuka + selfie bukti.
        setHint('Mengenali wajah…');
        let face = null;
        for (let i = 0; i < 6 && scanRef.current === id; i++) {
            const f = await detect(api, video, true).catch(() => null);
            if (f?.count === 1 && f.descriptor) {
                face = f;
                break;
            }
        }
        if (scanRef.current !== id) return;
        if (!face) return finish({ ok: false, title: 'Wajah tidak terbaca', message: 'Tetap hadapkan wajah ke kamera, lalu coba lagi.' });

        try {
            const res = await http.post(
                route('attendance.scan'),
                sanitize({ mode: m, descriptor: face.descriptor, photo: snapshot(video), latitude: gps.lat, longitude: gps.lng, accuracy: Math.round(gps.accuracy) }),
                { timeout: 30000 },
            );
            setToday(res.today);
            finish({ ok: true, title: res.data.barber, message: res.message, mode: m });
        } catch (err) {
            const detail = err.errors?.face ?? err.errors?.location ?? err.errors?.photo ?? Object.values(err.errors ?? {})[0];
            finish({ ok: false, title: err.status === 409 ? 'Sudah tercatat' : 'Absen gagal', message: detail ?? err.message });
        }
    };

    const cancel = () => finish(null);

    const loadingText = !ready.models ? 'Memuat pengenal wajah…' : !ready.camera ? 'Menyalakan kamera…' : null;

    return (
        <div className="flex min-h-screen flex-col bg-slate-950 text-white">
            <Head title="Absen Kapster" />

            <header className="flex items-center justify-between gap-4 px-6 py-4">
                <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-slate-900">
                        <Icon name="face" className="h-5 w-5" />
                    </span>
                    <div>
                        <p className="font-semibold">Absen Kapster</p>
                        <p className="text-xs text-slate-400">{outlet?.name}</p>
                    </div>
                </div>
                <div className="text-right">
                    <p className="text-3xl font-semibold tabular-nums">{formatTime(clock)}</p>
                    <p className="text-xs text-slate-400">{formatLongDate(clock)}</p>
                </div>
            </header>

            <main className="grid flex-1 gap-6 px-6 pb-6 lg:grid-cols-[1fr_22rem]">
                <section className="relative flex min-h-[20rem] items-center justify-center overflow-hidden rounded-3xl bg-black ring-1 ring-white/10">
                    <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />

                    {/* Bingkai wajah */}
                    <div
                        className={cx(
                            'pointer-events-none relative h-[62%] aspect-[3/4] rounded-[50%] border-4 transition-colors',
                            mode ? 'border-amber-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.55)]' : 'border-white/30 shadow-[0_0_0_9999px_rgba(2,6,23,0.35)]',
                        )}
                    />

                    {(fatal || loadingText) && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/85 p-8 text-center">
                            {fatal ? (
                                <>
                                    <Icon name="alert" className="h-10 w-10 text-red-400" />
                                    <p className="max-w-md text-lg font-medium">{fatal}</p>
                                </>
                            ) : (
                                <>
                                    <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-amber-400" />
                                    <p className="text-lg">{loadingText}</p>
                                    <p className="text-sm text-slate-400">Pertama kali butuh beberapa detik (± 7 MB), selanjutnya lebih cepat.</p>
                                </>
                            )}
                        </div>
                    )}

                    {mode && (
                        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 bg-gradient-to-t from-slate-950 to-transparent p-6 pt-16">
                            <div>
                                <p className="text-sm uppercase tracking-wide text-amber-300">{mode === 'in' ? 'Absen masuk' : 'Absen pulang'}</p>
                                <p className="text-2xl font-semibold">{hint}</p>
                            </div>
                            <button type="button" onClick={cancel} className="rounded-xl px-4 py-2 text-sm font-semibold ring-1 ring-white/30 hover:bg-white/10">
                                Batal
                            </button>
                        </div>
                    )}

                    {result && (
                        <button
                            type="button"
                            onClick={() => setResult(null)}
                            className={cx('absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center', result.ok ? 'bg-emerald-600/95' : 'bg-red-700/95')}
                        >
                            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/20">
                                <Icon name={result.ok ? 'check' : 'x'} className="h-10 w-10" />
                            </span>
                            <p className="text-3xl font-bold">{result.title}</p>
                            <p className="max-w-lg text-lg">{result.message}</p>
                        </button>
                    )}
                </section>

                <aside className="flex flex-col gap-4">
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                        {[
                            { m: 'in', label: 'Absen Masuk', icon: 'arrow-down', cls: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' },
                            { m: 'out', label: 'Absen Pulang', icon: 'logout', cls: 'bg-amber-400 hover:bg-amber-300 text-slate-950' },
                        ].map((b) => (
                            <button
                                key={b.m}
                                type="button"
                                onClick={() => start(b.m)}
                                disabled={!canScan || !!mode}
                                className={cx(
                                    'flex items-center justify-center gap-3 rounded-2xl px-6 py-6 text-xl font-bold shadow-lg transition disabled:cursor-not-allowed disabled:opacity-40',
                                    b.cls,
                                    mode === b.m && 'ring-4 ring-white/60',
                                )}
                            >
                                <Icon name={b.icon} className="h-7 w-7" /> {b.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {location.lat === null ? (
                            <Chip icon="location">Lokasi outlet belum diatur (Setting → Absensi)</Chip>
                        ) : gpsError ? (
                            <Chip icon="location">{gpsError}</Chip>
                        ) : !gps ? (
                            <Chip warn icon="location">
                                Mencari lokasi…
                            </Chip>
                        ) : (
                            <Chip ok={inRange} icon="location">
                                {distance} m dari outlet {inRange ? '' : `(maks. ${location.radius} m)`}
                            </Chip>
                        )}
                        <Chip ok={enrolled > 0} icon="face">
                            {enrolled > 0 ? `${enrolled} wajah kapster terdaftar` : 'Belum ada wajah terdaftar'}
                        </Chip>
                    </div>

                    <div className="flex min-h-0 flex-1 flex-col rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
                        <p className="mb-2 text-sm font-semibold text-slate-300">Hari ini</p>
                        {today.length === 0 ? (
                            <p className="text-sm text-slate-500">Belum ada yang absen.</p>
                        ) : (
                            <ul className="-mr-2 max-h-80 space-y-1 overflow-y-auto pr-2">
                                {today.map((a) => (
                                    <li key={a.id} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-white/5">
                                        <span className="truncate font-medium">{a.barber}</span>
                                        <span className="shrink-0 tabular-nums text-slate-400">
                                            <span className="text-emerald-300">{a.in ?? '--:--'}</span> – <span className="text-amber-300">{a.out ?? '--:--'}</span>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <Link href={route('dashboard')} className="text-center text-xs text-slate-500 hover:text-slate-300">
                        Keluar dari mode absen
                    </Link>
                </aside>
            </main>
        </div>
    );
}
