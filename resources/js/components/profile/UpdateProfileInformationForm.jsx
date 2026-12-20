import { Link, useForm, usePage } from '@inertiajs/react';
import { Button, Field, Input } from '../ui';

export default function UpdateProfileInformationForm({ mustVerifyEmail, status }) {
    const user = usePage().props.auth.user;
    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        name: user.name,
        username: user.username,
        email: user.email,
    });

    const submit = (e) => {
        e.preventDefault();
        patch(route('profile.update'), { preserveScroll: true });
    };

    return (
        <section>
            <h2 className="text-base font-semibold text-slate-900">Informasi profile</h2>
            <p className="mt-1 text-sm text-slate-500">Ubah nama, username (untuk login), dan email.</p>

            <form onSubmit={submit} className="mt-5 space-y-4">
                <Field label="Nama" error={errors.name}>
                    <Input value={data.name} onChange={(e) => setData('name', e.target.value)} autoComplete="name" required />
                </Field>
                <Field label="Username" error={errors.username}>
                    <Input value={data.username} onChange={(e) => setData('username', e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required />
                </Field>
                <Field label="Email" error={errors.email}>
                    <Input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} autoComplete="email" required />
                </Field>

                {mustVerifyEmail && user.email_verified_at === null && (
                    <p className="text-sm text-slate-700">
                        Email Anda belum terverifikasi.{' '}
                        <Link href={route('verification.send')} method="post" as="button" className="underline">
                            Kirim ulang email verifikasi.
                        </Link>
                        {status === 'verification-link-sent' && <span className="mt-2 block text-emerald-600">Link verifikasi baru telah dikirim.</span>}
                    </p>
                )}

                <div className="flex items-center gap-4">
                    <Button type="submit" disabled={processing}>
                        Simpan
                    </Button>
                    {recentlySuccessful && <p className="text-sm text-emerald-600">Tersimpan.</p>}
                </div>
            </form>
        </section>
    );
}
