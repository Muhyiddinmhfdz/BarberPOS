import { Link, useForm } from '@inertiajs/react';
import { Button } from '../../components/ui';
import GuestLayout from '../../layouts/GuestLayout';

export default function VerifyEmail({ status }) {
    const { post, processing } = useForm({});

    return (
        <GuestLayout title="Verifikasi Email">
            <p className="mb-4 text-sm text-slate-600">
                Terima kasih telah mendaftar. Silakan verifikasi email Anda melalui link yang kami kirim. Belum menerima email? Kirim ulang di bawah.
            </p>

            {status === 'verification-link-sent' && (
                <div className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Link verifikasi baru telah dikirim ke email Anda.</div>
            )}

            <div className="flex items-center justify-between">
                <Button onClick={() => post(route('verification.send'))} disabled={processing}>
                    Kirim ulang email verifikasi
                </Button>
                <Link href={route('logout')} method="post" as="button" className="text-sm text-slate-600 underline hover:text-slate-900">
                    Logout
                </Link>
            </div>
        </GuestLayout>
    );
}
