import { useForm } from '@inertiajs/react';
import { useRef, useState } from 'react';
import Modal from '../Modal';
import { Button, Field, Input } from '../ui';

export default function DeleteUserForm() {
    const [confirming, setConfirming] = useState(false);
    const passwordInput = useRef();

    const { data, setData, delete: destroy, processing, reset, errors, clearErrors } = useForm({ password: '' });

    const close = () => {
        setConfirming(false);
        clearErrors();
        reset();
    };

    const submit = (e) => {
        e.preventDefault();
        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: () => close(),
            onError: () => passwordInput.current?.focus(),
            onFinish: () => reset(),
        });
    };

    return (
        <section>
            <h2 className="text-base font-semibold text-slate-900">Hapus akun</h2>
            <p className="mt-1 text-sm text-slate-500">
                Setelah akun dihapus, semua akses outlet Anda hilang permanen. Owner tunggal sebuah outlet tidak dapat menghapus akunnya.
            </p>

            <Button variant="danger" className="mt-4" onClick={() => setConfirming(true)}>
                Hapus akun
            </Button>

            <Modal show={confirming} onClose={close}>
                <form onSubmit={submit} className="p-6">
                    <h3 className="text-lg font-semibold text-slate-900">Yakin ingin menghapus akun?</h3>
                    <p className="mt-1 text-sm text-slate-500">Masukkan password untuk konfirmasi.</p>

                    <Field error={errors.password} className="mt-4">
                        <Input ref={passwordInput} type="password" value={data.password} onChange={(e) => setData('password', e.target.value)} placeholder="Password" autoFocus />
                    </Field>

                    <div className="mt-6 flex justify-end gap-3">
                        <Button variant="secondary" onClick={close}>
                            Batal
                        </Button>
                        <Button type="submit" variant="danger" disabled={processing}>
                            Hapus akun
                        </Button>
                    </div>
                </form>
            </Modal>
        </section>
    );
}
