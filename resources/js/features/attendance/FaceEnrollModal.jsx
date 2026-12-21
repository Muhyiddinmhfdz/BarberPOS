import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { toast } from '../../components/Toast';
import { Button, cx } from '../../components/ui';
import { bigEnough, detect, loadFaceApi, secureContextOk, startCamera } from '../../lib/face';
import { http } from '../../lib/http';

const SAMPLES = 3;
const GAP_MS = 700; // jeda antar sampel agar posisi wajah sedikit berbeda

/**
 * Daftarkan wajah kapster untuk absensi: ambil 3 sampel wajah dari kamera + persetujuan kapster.
 * Yang dikirim ke server hanya vektor 128 angka per sampel (foto tidak disimpan).
 */
export default function FaceEnrollModal({ barber, onClose }) {
    const show = !!barber;
    const videoRef = useRef(null);
    const runRef = useRef(0);
    const [status, setStatus] = useState('loading'); // loading | ready | capturing | done | error
    const [error, setError] = useState(null);
    const [hint, setHint] = useState('');
    const [samples, setSamples] = useState([]);
    const [consent, setConsent] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!show) return;
        setSamples([]);
        setConsent(false);
        setHint('');
        setError(null);
        if (!secureContextOk()) {
            setStatus('error');
            setError('Kamera hanya bisa dipakai lewat HTTPS (atau localhost).');
            return;
        }
        setStatus('loading');
        let stop = () => {};
        let cancelled = false;
        // <video> baru ada setelah Modal selesai dipasang: tunggu beberapa frame.
        const videoReady = async () => {
            for (let i = 0; i < 30 && !videoRef.current; i++) await new Promise((r) => requestAnimationFrame(r));
            if (!videoRef.current) throw new Error('Kamera tidak bisa dibuka.');
            return startCamera(videoRef.current);
        };
        Promise.all([loadFaceApi(), videoReady()])
            .then(([, s]) => (cancelled ? s() : ((stop = s), setStatus('ready'))))
            .catch((e) => {
                if (cancelled) return;
                setStatus('error');
                setError(e?.message?.startsWith('Izin') || e?.message?.startsWith('Kamera') ? e.message : 'Pengenal wajah gagal dimuat. Periksa koneksi lalu coba lagi.');
            });
        return () => {
            cancelled = true;
            runRef.current++;
            stop();
        };
    }, [show]);

    const capture = async () => {
        const id = ++runRef.current;
        const api = await loadFaceApi();
        const video = videoRef.current;
        const got = [];
        setSamples([]);
        setStatus('capturing');
        const started = Date.now();
        while (runRef.current === id && got.length < SAMPLES) {
            if (Date.now() - started > 20000) {
                setStatus('ready');
                setHint('Waktu habis. Pastikan wajah terlihat jelas dan cahaya cukup, lalu coba lagi.');
                return;
            }
            const f = await detect(api, video, true).catch(() => ({ count: 0 }));
            if (runRef.current !== id) return;
            if (f.count === 0) setHint('Wajah belum terlihat.');
            else if (f.count > 1) setHint('Hanya kapster yang boleh terlihat di kamera.');
            else if (!bigEnough(f.box, video)) setHint('Mendekat sedikit ke kamera.');
            else if (f.score < 0.6) setHint('Wajah kurang jelas. Hadap lurus & cari cahaya yang terang.');
            else {
                got.push(f.descriptor);
                setSamples([...got]);
                setHint(got.length < SAMPLES ? 'Bagus! Gerakkan kepala sedikit…' : '');
                await new Promise((r) => setTimeout(r, GAP_MS));
                continue;
            }
            await new Promise((r) => setTimeout(r, 120));
        }
        if (runRef.current === id) setStatus('done');
    };

    const save = async () => {
        if (saving || samples.length < SAMPLES) return;
        if (!consent) return toast.error('Centang persetujuan kapster dulu.');
        setSaving(true);
        try {
            const res = await http.post(route('barbers.face.store', barber.id), { descriptors: samples, consent: true });
            toast.success(res.message);
            router.reload({ only: ['items'] });
            onClose();
        } catch (err) {
            toast.error(Object.values(err.errors ?? {})[0] ?? err.message);
        } finally {
            setSaving(false);
        }
    };

    const remove = async () => {
        if (!window.confirm(`Hapus data wajah ${barber.name}? Kapster ini tidak bisa absen sampai didaftarkan lagi.`)) return;
        setSaving(true);
        try {
            const res = await http.delete(route('barbers.face.destroy', barber.id));
            toast.success(res.message);
            router.reload({ only: ['items'] });
            onClose();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal show={show} onClose={onClose} maxWidth="max-w-xl">
            {barber && (
                <div>
                    <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
                        <div>
                            <h2 className="text-lg font-semibold text-slate-900">Daftarkan wajah · {barber.name}</h2>
                            <p className="text-sm text-slate-500">
                                {barber.face_samples > 0 ? 'Sudah terdaftar. Ambil ulang untuk mengganti data wajah lama.' : 'Dipakai untuk absen di tablet outlet.'}
                            </p>
                        </div>
                        <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Tutup">
                            <Icon name="x" className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="space-y-4 px-6 py-5">
                        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-900">
                            <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                <div
                                    className={cx(
                                        'h-[70%] aspect-[3/4] rounded-[50%] border-4',
                                        status === 'done' ? 'border-emerald-400' : status === 'capturing' ? 'border-amber-400' : 'border-white/40',
                                    )}
                                />
                            </div>
                            {status === 'loading' && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/80 text-sm text-white">
                                    <span className="h-8 w-8 animate-spin rounded-full border-4 border-white/20 border-t-amber-400" />
                                    Memuat kamera & pengenal wajah…
                                </div>
                            )}
                            {status === 'error' && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/90 p-6 text-center text-sm text-white">
                                    <Icon name="alert" className="h-8 w-8 text-red-400" />
                                    {error}
                                </div>
                            )}
                            {(hint || status === 'done') && (
                                <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/90 to-transparent px-4 pb-3 pt-8 text-center text-sm font-medium text-white">
                                    {status === 'done' ? '✓ Wajah berhasil diambil' : hint}
                                </p>
                            )}
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="flex flex-1 gap-1.5">
                                {Array.from({ length: SAMPLES }, (_, i) => (
                                    <span key={i} className={cx('h-2 flex-1 rounded-full', i < samples.length ? 'bg-emerald-500' : 'bg-slate-200')} />
                                ))}
                            </div>
                            <Button variant="secondary" onClick={capture} disabled={status === 'loading' || status === 'error' || status === 'capturing'}>
                                {status === 'capturing' ? 'Mengambil…' : samples.length ? 'Ambil ulang' : 'Ambil wajah'}
                            </Button>
                        </div>

                        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50">
                            <input
                                type="checkbox"
                                checked={consent}
                                onChange={(e) => setConsent(e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-amber-400"
                            />
                            <span className="text-slate-600">
                                <b className="text-slate-800">{barber.name}</b> setuju data wajahnya (berupa kode angka, bukan foto) disimpan dan dipakai hanya untuk absensi di
                                outlet ini, dan bisa dihapus kapan saja.
                            </span>
                        </label>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
                        {barber.face_samples > 0 ? (
                            <button type="button" onClick={remove} disabled={saving} className="text-sm font-semibold text-red-600 hover:underline disabled:opacity-50">
                                Hapus data wajah
                            </button>
                        ) : (
                            <span />
                        )}
                        <div className="flex gap-2">
                            <Button variant="secondary" onClick={onClose}>
                                Batal
                            </Button>
                            <Button onClick={save} disabled={saving || samples.length < SAMPLES || !consent}>
                                {saving ? 'Menyimpan…' : 'Simpan wajah'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </Modal>
    );
}
