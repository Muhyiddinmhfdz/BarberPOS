/**
 * Pengenalan wajah di browser (face-api, open-source, tanpa biaya/API luar).
 * Library & model (± 7 MB) baru dimuat saat halaman absensi/daftar wajah dibuka, lalu di-cache browser.
 * Hasilnya vektor 128 angka; pencocokan dengan kapster dilakukan di server.
 */
let loading = null;

export const MODELS_URL = '/models/face-api';

/** Muat library + model sekali saja. */
export function loadFaceApi() {
    loading ??= (async () => {
        const faceapi = await import('@vladmandic/face-api');
        try {
            await faceapi.tf.setBackend('webgl');
        } catch {
            await faceapi.tf.setBackend('cpu');
        }
        await faceapi.tf.ready();
        await Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_URL),
            faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URL),
            faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URL),
        ]);
        return faceapi;
    })().catch((e) => {
        loading = null; // boleh dicoba lagi
        throw e;
    });
    return loading;
}

/** Kamera & GPS hanya jalan di HTTPS (atau localhost). */
export const secureContextOk = () => typeof window !== 'undefined' && window.isSecureContext;

/** Nyalakan kamera depan ke elemen <video>. Kembalikan fungsi untuk mematikannya. */
export async function startCamera(video) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Browser ini tidak mendukung kamera.');
    let stream;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch (e) {
        throw new Error(
            e?.name === 'NotAllowedError'
                ? 'Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan browser.'
                : 'Kamera tidak bisa dibuka. Pastikan tidak dipakai aplikasi lain.',
        );
    }
    video.srcObject = stream;
    await video.play().catch(() => {});
    return () => stream.getTracks().forEach((t) => t.stop());
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Eye aspect ratio: kecil saat mata terpejam. */
const ear = (eye) => (dist(eye[1], eye[5]) + dist(eye[2], eye[4])) / (2 * dist(eye[0], eye[3]));

/**
 * Deteksi wajah di frame video saat ini.
 * withDescriptor=false lebih ringan (untuk cek kedip); descriptor dihitung hanya saat dibutuhkan.
 * @returns {{count:number, score?:number, eye?:number, descriptor?:number[], box?:object}}
 */
export async function detect(faceapi, video, withDescriptor = false) {
    const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
    let task = faceapi.detectAllFaces(video, options).withFaceLandmarks();
    if (withDescriptor) task = task.withFaceDescriptors();
    const faces = await task;
    if (faces.length !== 1) return { count: faces.length };
    const f = faces[0];
    const lm = f.landmarks;
    return {
        count: 1,
        score: f.detection.score,
        box: f.detection.box,
        eye: (ear(lm.getLeftEye()) + ear(lm.getRightEye())) / 2,
        descriptor: f.descriptor ? Array.from(f.descriptor, (v) => Math.round(v * 1e5) / 1e5) : undefined,
    };
}

/** Wajah cukup besar (tidak terlalu jauh dari tablet). */
export const bigEnough = (box, video) => box && box.width >= video.videoWidth * 0.22;

/**
 * Deteksi kedipan: mata terbuka → terpejam (EAR turun < 75% rata-rata) → terbuka lagi.
 * Mencegah absen pakai foto diam. Panggil update(eye) per frame; kembalikan true saat kedip selesai.
 */
export function blinkDetector() {
    let baseline = null;
    let closed = false;
    return {
        update(eye) {
            if (eye == null) return false;
            if (baseline === null) baseline = eye;
            if (!closed && eye < baseline * 0.75) closed = true;
            else if (closed && eye > baseline * 0.88) return true;
            if (!closed) baseline = baseline * 0.8 + eye * 0.2;
            return false;
        },
        reset() {
            baseline = null;
            closed = false;
        },
    };
}

/** Selfie bukti: JPEG kecil (lebar 480 px) dari frame video. */
export function snapshot(video, width = 480) {
    const canvas = document.createElement('canvas');
    const scale = width / (video.videoWidth || width);
    canvas.width = width;
    canvas.height = Math.round((video.videoHeight || width * 0.75) * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.7);
}

/** Jarak dua titik GPS dalam meter (sama dengan perhitungan server). */
export function meters(lat1, lng1, lat2, lng2) {
    const rad = (d) => (d * Math.PI) / 180;
    const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Pantau posisi GPS. onChange({lat,lng,accuracy}) / onError(pesan). Kembalikan fungsi berhenti. */
export function watchLocation(onChange, onError) {
    if (!navigator.geolocation) {
        onError('Perangkat ini tidak mendukung GPS.');
        return () => {};
    }
    const id = navigator.geolocation.watchPosition(
        (p) => onChange({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
        (e) => onError(e.code === 1 ? 'Izin lokasi ditolak. Izinkan lokasi (GPS) untuk situs ini di pengaturan browser.' : 'Lokasi belum terbaca. Pastikan GPS menyala.'),
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
}
