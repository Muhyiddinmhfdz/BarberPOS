import { useState } from 'react';
import Modal from '../Modal';
import { Button, Field } from '../ui';
import { request } from '../../lib/http';
import { SectionHeader } from './SectionHeader';
import { PasswordInput } from './UpdatePasswordForm';

/** Hapus akun (konfirmasi password di modal). Diblokir server jika satu-satunya owner / sudah punya transaksi. */
export default function DeleteUserForm({ deleteBlock = null }) {
    const [confirming, setConfirming] = useState(false);
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [processing, setProcessing] = useState(false);

    const close = () => {
        if (processing) return;
        setConfirming(false);
        setPassword('');
        setError(null);
    };

    const submit = async (e) => {
        e.preventDefault();
        if (processing) return;
        setProcessing(true);
        setError(null);
        try {
            const res = await request(route('profile.destroy'), { method: 'DELETE', body: { password } });
            window.location.href = res?.redirect ?? '/';
        } catch (err) {
            setError(err.errors?.password ?? err.message);
            setPassword('');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-red-200">
            <SectionHeader icon="trash" tone="red" title="Hapus akun" description="Akun dan semua akses outlet Anda hilang permanen." />

            {deleteBlock ? (
                <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600 ring-1 ring-slate-200">{deleteBlock}</div>
            ) : (
                <div className="mt-4 flex justify-end">
                    <Button variant="danger" onClick={() => setConfirming(true)}>
                        Hapus akun saya
                    </Button>
                </div>
            )}

            <Modal show={confirming} onClose={close} maxWidth="max-w-md">
                <form onSubmit={submit} className="p-6">
                    <h3 className="text-lg font-semibold text-slate-900">Yakin ingin menghapus akun?</h3>
                    <p className="mt-1 text-sm text-slate-500">Tindakan ini tidak bisa dibatalkan. Masukkan password untuk konfirmasi.</p>

                    <Field error={error} className="mt-4">
                        <PasswordInput
                            value={password}
                            onChange={(e) => (setPassword(e.target.value), setError(null))}
                            placeholder="Password"
                            autoComplete="current-password"
                            autoFocus
                        />
                    </Field>

                    <div className="mt-6 flex justify-end gap-3">
                        <Button variant="secondary" onClick={close}>
                            Batal
                        </Button>
                        <Button type="submit" variant="danger" disabled={processing || !password}>
                            {processing ? 'Menghapus...' : 'Hapus akun'}
                        </Button>
                    </div>
                </form>
            </Modal>
        </section>
    );
}
