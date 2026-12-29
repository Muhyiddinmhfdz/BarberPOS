import { Link, useForm } from '@inertiajs/react';
import { useEffect } from 'react';
import { Button, Checkbox, Field, Input } from '../../components/ui';
import { isUnsent, loadQueue, useQueue } from '../../features/offline/queue';
import { forgetSession } from '../../features/offline/session';
import GuestLayout from '../../layouts/GuestLayout';

export default function Login({ status, canResetPassword }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        username: '',
        password: '',
        remember: false,
    });

    const unsent = useQueue().filter(isUnsent).length;

    // Halaman login berarti tidak ada sesi: data POS user sebelumnya dihapus dari perangkat
    // (termasuk jika sesi habis sendiri). Transaksi yang belum terkirim tetap ada.
    useEffect(() => {
        forgetSession();
        loadQueue();
    }, []);

    const submit = (e) => {
        e.preventDefault();
        post(route('login'), { onFinish: () => reset('password') });
    };

    return (
        <GuestLayout title="Login">
            <h1 className="mb-5 text-lg font-semibold text-slate-900">Masuk ke akun Anda</h1>

            {status && <div className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{status}</div>}

            {unsent > 0 && (
                <div className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{unsent} transaksi offline menunggu dikirim. Login untuk mengirimnya.</div>
            )}

            <form onSubmit={submit} className="space-y-4">
                <Field label="Username" error={errors.username}>
                    <Input
                        id="username"
                        name="username"
                        value={data.username}
                        onChange={(e) => setData('username', e.target.value)}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        autoFocus
                        required
                    />
                </Field>

                <Field label="Password" error={errors.password}>
                    <Input
                        id="password"
                        type="password"
                        name="password"
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        autoComplete="current-password"
                        required
                    />
                </Field>

                <label className="flex items-center gap-2">
                    <Checkbox name="remember" checked={data.remember} onChange={(e) => setData('remember', e.target.checked)} />
                    <span className="text-sm text-slate-600">Ingat saya</span>
                </label>

                <Button type="submit" className="w-full py-3" disabled={processing}>
                    Masuk
                </Button>

                <div className="flex items-center justify-between text-sm">
                    {canResetPassword && (
                        <Link href={route('password.request')} className="text-slate-600 underline hover:text-slate-900">
                            Lupa password?
                        </Link>
                    )}
                    <Link href={route('register')} className="text-slate-600 underline hover:text-slate-900">
                        Daftar akun baru
                    </Link>
                </div>
            </form>
        </GuestLayout>
    );
}
