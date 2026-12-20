import { useForm } from '@inertiajs/react';
import { Button, Field, Input } from '../../components/ui';
import GuestLayout from '../../layouts/GuestLayout';

export default function ResetPassword({ token, email }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('password.store'), { onFinish: () => reset('password', 'password_confirmation') });
    };

    return (
        <GuestLayout title="Reset Password">
            <h1 className="mb-5 text-lg font-semibold text-slate-900">Buat password baru</h1>

            <form onSubmit={submit} className="space-y-4">
                <Field label="Email" error={errors.email}>
                    <Input type="email" name="email" value={data.email} onChange={(e) => setData('email', e.target.value)} autoComplete="username" required />
                </Field>

                <Field label="Password baru" error={errors.password}>
                    <Input type="password" name="password" value={data.password} onChange={(e) => setData('password', e.target.value)} autoComplete="new-password" autoFocus required />
                </Field>

                <Field label="Konfirmasi password" error={errors.password_confirmation}>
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
                    Simpan password
                </Button>
            </form>
        </GuestLayout>
    );
}
