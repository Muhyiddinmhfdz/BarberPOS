import { Head, Link } from '@inertiajs/react';

const MESSAGES = {
    403: ['Akses ditolak', 'Anda tidak memiliki izin untuk membuka halaman atau data ini.'],
    404: ['Halaman tidak ditemukan', 'Data yang Anda cari tidak ada atau bukan milik outlet aktif.'],
    500: ['Terjadi kesalahan', 'Ada masalah di server. Silakan coba lagi.'],
    503: ['Sedang perawatan', 'Aplikasi sedang dalam perawatan. Silakan coba beberapa saat lagi.'],
};

export default function Error({ status }) {
    const [title, description] = MESSAGES[status] ?? MESSAGES[500];

    return (
        <div className="flex min-h-full flex-col items-center justify-center bg-slate-100 p-6 text-center">
            <Head title={title} />
            <p className="text-6xl font-bold text-slate-300">{status}</p>
            <h1 className="mt-4 text-xl font-semibold text-slate-900">{title}</h1>
            <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
            <Link href="/" className="mt-6 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
                Kembali ke beranda
            </Link>
        </div>
    );
}
