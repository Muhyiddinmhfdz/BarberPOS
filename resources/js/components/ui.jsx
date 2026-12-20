/* Komponen form & tombol yang dipakai ulang di semua halaman. */
import { forwardRef } from 'react';

const cx = (...classes) => classes.filter(Boolean).join(' ');

const inputBase =
    'block w-full rounded-lg border-slate-300 shadow-sm focus:border-amber-500 focus:ring-amber-500 disabled:bg-slate-50 disabled:text-slate-500';

export function Label({ htmlFor, children, className }) {
    return (
        <label htmlFor={htmlFor} className={cx('block text-sm font-medium text-slate-700', className)}>
            {children}
        </label>
    );
}

export const Input = forwardRef(function Input({ className, ...props }, ref) {
    return <input ref={ref} {...props} className={cx(inputBase, 'mt-1', className)} />;
});

export function Textarea({ className, ...props }) {
    return <textarea {...props} className={cx(inputBase, 'mt-1', className)} />;
}

export function Select({ className, children, ...props }) {
    return (
        <select {...props} className={cx('rounded-lg border-slate-300 text-sm shadow-sm focus:border-amber-500 focus:ring-amber-500 disabled:bg-slate-50 disabled:text-slate-400', className)}>
            {children}
        </select>
    );
}

export function Checkbox({ className, ...props }) {
    return <input type="checkbox" {...props} className={cx('rounded border-slate-300 text-amber-500 shadow-sm focus:ring-amber-500', className)} />;
}

export function InputError({ message, className }) {
    return message ? <p className={cx('mt-1.5 text-sm text-red-600', className)}>{message}</p> : null;
}

export function Hint({ children }) {
    return <p className="mt-1 text-xs text-slate-500">{children}</p>;
}

/** Label + input + pesan error dalam satu baris. */
export function Field({ label, error, hint, children, className }) {
    return (
        <div className={className}>
            {label && <Label>{label}</Label>}
            {children}
            {hint && <Hint>{hint}</Hint>}
            <InputError message={error} />
        </div>
    );
}

const buttonBase =
    'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export function Button({ variant = 'primary', className, type = 'button', ...props }) {
    const variants = {
        primary: 'bg-slate-900 text-white hover:bg-slate-800 focus:ring-slate-900',
        accent: 'bg-amber-400 text-slate-900 hover:bg-amber-300 focus:ring-amber-400',
        secondary: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus:ring-slate-400',
        danger: 'bg-red-600 text-white hover:bg-red-500 focus:ring-red-600',
    };

    return <button type={type} {...props} className={cx(buttonBase, variants[variant], className)} />;
}

export function Card({ className, children }) {
    return <section className={cx('rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200', className)}>{children}</section>;
}

export function RoleBadge({ role, className }) {
    if (!role) return null;

    const colors = {
        owner: 'bg-amber-100 text-amber-800 ring-amber-200',
        admin: 'bg-sky-100 text-sky-800 ring-sky-200',
        cashier: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
    };

    return (
        <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', colors[role.value], className)}>
            {role.label}
        </span>
    );
}

export function StatusBadge({ active }) {
    return active ? (
        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">Aktif</span>
    ) : (
        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600">Nonaktif</span>
    );
}

export { cx };
