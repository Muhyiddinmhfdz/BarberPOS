import { forwardRef, useRef, useState } from 'react';
import Icon from '../Icon';
import { toast } from '../Toast';
import { Button, Field, Input, cx } from '../ui';
import { http } from '../../lib/http';
import { SectionHeader } from './SectionHeader';

/** Input password dengan tombol lihat/sembunyikan. */
export const PasswordInput = forwardRef(function PasswordInput({ className, ...props }, ref) {
    const [show, setShow] = useState(false);
    return (
        <div className="relative">
            <Input ref={ref} type={show ? 'text' : 'password'} className={cx('pr-11', className)} {...props} />
            <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute right-1.5 top-1/2 mt-0.5 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label={show ? 'Sembunyikan password' : 'Lihat password'}
                tabIndex={-1}
            >
                <Icon name={show ? 'eye-off' : 'eye'} className="h-4 w-4" />
            </button>
        </div>
    );
});

/** Perkiraan kekuatan password (0-4) untuk indikator, bukan aturan server. */
function strength(pw) {
    if (!pw) return null;
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (pw.length < 8) score = Math.min(score, 1);
    const levels = [
        { label: 'Terlalu pendek', color: 'bg-red-500', text: 'text-red-600' },
        { label: 'Lemah', color: 'bg-red-500', text: 'text-red-600' },
        { label: 'Cukup', color: 'bg-amber-500', text: 'text-amber-600' },
        { label: 'Kuat', color: 'bg-emerald-500', text: 'text-emerald-600' },
        { label: 'Sangat kuat', color: 'bg-emerald-600', text: 'text-emerald-700' },
    ];
    const level = pw.length < 8 ? 0 : Math.min(4, Math.max(1, score - 1));
    return { score: level, ...levels[level] };
}

const EMPTY = { current_password: '', password: '', password_confirmation: '' };

/** Ganti password. Password tidak disanitasi (spasi/simbol bagian dari password), tetap fetch JSON + try/catch. */
export default function UpdatePasswordForm() {
    const [data, setData] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [processing, setProcessing] = useState(false);
    const currentRef = useRef(null);
    const newRef = useRef(null);

    const set = (key) => (e) => {
        setData((d) => ({ ...d, [key]: e.target.value }));
        setErrors((er) => ({ ...er, [key]: undefined }));
    };

    const meter = strength(data.password);
    const mismatch = data.password_confirmation && data.password !== data.password_confirmation;
    const match = data.password_confirmation && data.password === data.password_confirmation;
    const ready = data.current_password && data.password.length >= 8 && match;

    const submit = async (e) => {
        e.preventDefault();
        if (processing) return;
        setProcessing(true);
        setErrors({});
        try {
            const res = await http.put(route('password.update'), data);
            setData(EMPTY);
            toast.success(res.message);
        } catch (err) {
            const errs = err.errors ?? {};
            setErrors(errs);
            toast.error(err.message);
            if (errs.current_password) {
                setData((d) => ({ ...d, current_password: '' }));
                currentRef.current?.focus();
            } else if (errs.password) {
                setData((d) => ({ ...d, password: '', password_confirmation: '' }));
                newRef.current?.focus();
            }
        } finally {
            setProcessing(false);
        }
    };

    return (
        <section className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
            <form onSubmit={submit}>
                <div className="p-6">
                    <SectionHeader icon="lock" title="Ubah password" description="Minimal 8 karakter. Gabungkan huruf besar, kecil, angka, dan simbol agar sulit ditebak." />

                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <Field label="Password saat ini" error={errors.current_password} className="sm:col-span-2 sm:max-w-[calc(50%-0.5rem)]">
                            <PasswordInput ref={currentRef} value={data.current_password} onChange={set('current_password')} autoComplete="current-password" />
                        </Field>
                        <Field label="Password baru" error={errors.password}>
                            <PasswordInput ref={newRef} value={data.password} onChange={set('password')} autoComplete="new-password" maxLength={255} />
                            {meter && (
                                <div className="mt-2">
                                    <div className="flex gap-1">
                                        {[1, 2, 3, 4].map((i) => (
                                            <span key={i} className={cx('h-1 flex-1 rounded-full', i <= Math.max(meter.score, 1) ? meter.color : 'bg-slate-200')} />
                                        ))}
                                    </div>
                                    <p className={cx('mt-1 text-xs font-medium', meter.text)}>{meter.label}</p>
                                </div>
                            )}
                        </Field>
                        <Field label="Ulangi password baru" error={errors.password_confirmation}>
                            <PasswordInput value={data.password_confirmation} onChange={set('password_confirmation')} autoComplete="new-password" maxLength={255} />
                            {mismatch && <p className="mt-2 text-xs font-medium text-red-600">Belum sama dengan password baru.</p>}
                            {match && (
                                <p className="mt-2 flex items-center gap-1 text-xs font-medium text-emerald-600">
                                    <Icon name="check" className="h-3.5 w-3.5" /> Password cocok
                                </p>
                            )}
                        </Field>
                    </div>
                </div>

                <div className="flex items-center justify-end gap-3 rounded-b-xl border-t border-slate-100 bg-slate-50/70 px-6 py-3">
                    <Button type="submit" disabled={processing || !ready}>
                        {processing ? 'Menyimpan...' : 'Ubah password'}
                    </Button>
                </div>
            </form>
        </section>
    );
}
