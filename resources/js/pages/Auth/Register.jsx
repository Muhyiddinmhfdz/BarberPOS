import { Link, useForm } from '@inertiajs/react';
import { Button, Field, Input } from '../../components/ui';
import GuestLayout from '../../layouts/GuestLayout';

export default function Register() {
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        username: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('register'), { onFinish: () => reset('password', 'password_confirmation') });
    };

    return (
        <GuestLayout title="Daftar">
            <h1 className="mb-5 text-lg font-semibold text-slate-900">Daftar akun baru</h1>

            <form onSubmit={submit} className="space-y-4">
                <Field label="Nama" error={errors.name}>
                    <Input name="name" value={data.name} onChange={(e) => setData('name', e.target.value)} autoComplete="name" autoFocus required />
                </Field>

                <Field label="Username" error={errors.username} hint="Dipakai untuk login. Huruf kecil, angka, titik, atau underscore (3–30 karakter).">
                    <Input
                        name="username"
                        value={data.username}
                        onChange={(e) => setData('username', e.target.value)}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                    />
                </Field>

                <Field label="Email" error={errors.email}>
                    <Input type="email" name="email" value={data.email} onChange={(e) => setData('email', e.target.value)} autoComplete="email" required />
                </Field>

                <Field label="Password" error={errors.password}>
                    <Input type="password" name="password" value={data.password} onChange={(e) => setData('password', e.target.value)} autoComplete="new-password" required />
                </Field>

                <Field label="Konfirmasi Password" error={errors.password_confirmation}>
                    <Input
                        type="password"
                        name="password_confirmation"
                        value={data.password_confirmation}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        autoComplete="new-password"
                        required
                    />
                </Field>

                <Button type="submit" className="w-full py-3" disabled={processing}>
                    Daftar
                </Button>

                <p className="text-center text-sm">
                    <Link href={route('login')} className="text-slate-600 underline hover:text-slate-900">
                        Sudah punya akun? Masuk
                    </Link>
                </p>
            </form>
        </GuestLayout>
    );
}
