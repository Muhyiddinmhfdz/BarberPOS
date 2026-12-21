import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import Icon from '../Icon';
import { toast } from '../Toast';
import { Button, Field, Input } from '../ui';
import { http } from '../../lib/http';
import { sanitize } from '../../lib/sanitize';
import { SectionHeader } from './SectionHeader';

/** Nama, username (login) dan email. Dikirim lewat fetch JSON + sanitizer + try/catch. */
export default function UpdateProfileInformationForm({ mustVerifyEmail, status }) {
    const user = usePage().props.auth.user;
    const initial = { name: user.name ?? '', username: user.username ?? '', email: user.email ?? '' };
    const [data, setData] = useState(initial);
    const [saved, setSaved] = useState(initial);
    const [errors, setErrors] = useState({});
    const [processing, setProcessing] = useState(false);

    const dirty = Object.keys(data).some((k) => data[k] !== saved[k]);
    const set = (key) => (e) => {
        setData((d) => ({ ...d, [key]: e.target.value }));
        setErrors((er) => ({ ...er, [key]: undefined }));
    };

    const submit = async (e) => {
        e.preventDefault();
        if (processing) return;
        setProcessing(true);
        setErrors({});
        try {
            const payload = sanitize({ ...data, username: data.username.toLowerCase() });
            const res = await http.patch(route('profile.update'), payload);
            const fresh = { name: res.data.name, username: res.data.username, email: res.data.email };
            setData(fresh);
            setSaved(fresh);
            toast.success(res.message);
            router.reload({ only: ['auth'] }); // nama di bar atas ikut berubah
        } catch (err) {
            setErrors(err.errors ?? {});
            toast.error(err.message);
        } finally {
            setProcessing(false);
        }
    };

    return (
        <section className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
            <form onSubmit={submit}>
                <div className="p-6">
                    <SectionHeader icon="user" title="Informasi akun" description="Nama tampil di struk & riwayat transaksi. Username dipakai untuk login." />

                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <Field label="Nama lengkap" error={errors.name} className="sm:col-span-2">
                            <Input value={data.name} onChange={set('name')} autoComplete="name" maxLength={255} required />
                        </Field>
                        <Field label="Username" error={errors.username} hint="3–30 karakter: huruf kecil, angka, titik, underscore.">
                            <div className="relative">
                                <span className="pointer-events-none absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-sm text-slate-400">@</span>
                                <Input
                                    value={data.username}
                                    onChange={set('username')}
                                    autoComplete="username"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                    maxLength={30}
                                    className="pl-8"
                                    required
                                />
                            </div>
                        </Field>
                        <Field label="Email" error={errors.email}>
                            <div className="relative">
                                <Icon name="mail" className="pointer-events-none absolute left-3 top-1/2 mt-0.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <Input type="email" value={data.email} onChange={set('email')} autoComplete="email" maxLength={255} className="pl-9" required />
                            </div>
                        </Field>
                    </div>

                    {mustVerifyEmail && user.email_verified_at === null && (
                        <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                            Email Anda belum terverifikasi.{' '}
                            <Link href={route('verification.send')} method="post" as="button" className="font-semibold underline">
                                Kirim ulang email verifikasi
                            </Link>
                            {status === 'verification-link-sent' && <span className="mt-1 block text-emerald-700">Link verifikasi baru telah dikirim.</span>}
                        </div>
                    )}
                </div>

                <div className="flex items-center justify-end gap-3 rounded-b-xl border-t border-slate-100 bg-slate-50/70 px-6 py-3">
                    {dirty && (
                        <button type="button" onClick={() => (setData(saved), setErrors({}))} className="text-sm font-medium text-slate-500 hover:text-slate-800">
                            Batalkan perubahan
                        </button>
                    )}
                    <Button type="submit" disabled={processing || !dirty}>
                        {processing ? 'Menyimpan...' : 'Simpan perubahan'}
                    </Button>
                </div>
            </form>
        </section>
    );
}
