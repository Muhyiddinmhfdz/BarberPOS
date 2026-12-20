import { useForm } from '@inertiajs/react';
import { Button, Field, Input } from '../../components/ui';
import GuestLayout from '../../layouts/GuestLayout';

export default function ConfirmPassword() {
    const { data, setData, post, processing, errors, reset } = useForm({ password: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('password.confirm'), { onFinish: () => reset('password') });
    };

    return (
        <GuestLayout title="Konfirmasi Password">
            <p className="mb-4 text-sm text-slate-600">Area aman. Konfirmasi password Anda sebelum melanjutkan.</p>

            <form onSubmit={submit} className="space-y-4">
                <Field label="Password" error={errors.password}>
                    <Input type="password" name="password" value={data.password} onChange={(e) => setData('password', e.target.value)} autoFocus required />
                </Field>

                <Button type="submit" className="w-full py-3" disabled={processing}>
                    Konfirmasi
                </Button>
            </form>
        </GuestLayout>
    );
}
