import { useForm } from '@inertiajs/react';
import { useRef } from 'react';
import { Button, Field, Input } from '../ui';

export default function UpdatePasswordForm() {
    const passwordInput = useRef();
    const currentPasswordInput = useRef();

    const { data, setData, errors, put, reset, processing, recentlySuccessful } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const submit = (e) => {
        e.preventDefault();
        put(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => reset(),
            onError: (errs) => {
                if (errs.password) {
                    reset('password', 'password_confirmation');
                    passwordInput.current?.focus();
                }
                if (errs.current_password) {
                    reset('current_password');
                    currentPasswordInput.current?.focus();
                }
            },
        });
    };

    return (
        <section>
            <h2 className="text-base font-semibold text-slate-900">Ubah password</h2>
            <p className="mt-1 text-sm text-slate-500">Gunakan password yang panjang dan sulit ditebak.</p>

            <form onSubmit={submit} className="mt-5 space-y-4">
                <Field label="Password saat ini" error={errors.current_password}>
                    <Input ref={currentPasswordInput} type="password" value={data.current_password} onChange={(e) => setData('current_password', e.target.value)} autoComplete="current-password" />
                </Field>
                <Field label="Password baru" error={errors.password}>
                    <Input ref={passwordInput} type="password" value={data.password} onChange={(e) => setData('password', e.target.value)} autoComplete="new-password" />
                </Field>
                <Field label="Konfirmasi password baru" error={errors.password_confirmation}>
                    <Input type="password" value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} autoComplete="new-password" />
                </Field>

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
