import { Link, useForm } from '@inertiajs/react';
import { Button, Field, Input } from '../../components/ui';
import GuestLayout from '../../layouts/GuestLayout';

export default function ForgotPassword({ status }) {
    const { data, setData, post, processing, errors } = useForm({ email: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('password.email'));
    };

    return (
        <GuestLayout title="Lupa Password">
            <h1 className="text-lg font-semibold text-slate-900">Lupa password</h1>
            <p className="mb-5 mt-1 text-sm text-slate-500">Masukkan email akun Anda. Kami akan mengirim link untuk membuat password baru.</p>

            {status && <div className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{status}</div>}

            <form onSubmit={submit} className="space-y-4">
                <Field label="Email" error={errors.email}>
                    <Input type="email" name="email" value={data.email} onChange={(e) => setData('email', e.target.value)} autoFocus required />
                </Field>

                <Button type="submit" className="w-full py-3" disabled={processing}>
                    Kirim link reset password
                </Button>

                <p className="text-center text-sm">
                    <Link href={route('login')} className="text-slate-600 underline hover:text-slate-900">
                        Kembali ke login
                    </Link>
                </p>
            </form>
        </GuestLayout>
    );
}
