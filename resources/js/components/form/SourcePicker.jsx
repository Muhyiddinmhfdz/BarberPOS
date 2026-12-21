import { Link, usePage } from '@inertiajs/react';
import Icon from '../Icon';
import { cx } from '../ui';

/** Rekening awal: langsung terpilih bila hanya ada satu rekening aktif. */
export const defaultBank = (banks) => (banks.length === 1 ? banks[0].id : null);

/**
 * Sumber dana uang keluar = salah satu rekening di master Rekening Bank (outlet aktif).
 * banks = [{ id, bank, number, holder, label }] dari App\Support\FundSource::banks().
 */
export default function SourcePicker({ value, onChange, banks, error, label = 'Dibayar dari rekening' }) {
    const { can } = usePage().props;

    if (!banks.length) {
        return (
            <div>
                <p className="text-sm font-medium text-slate-700">{label}</p>
                <div className="mt-1 rounded-lg border border-dashed border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-800">
                    Belum ada rekening bank aktif.{' '}
                    {can['bank-accounts'] ? (
                        <Link href={route('bank-accounts.index')} className="font-semibold underline">
                            Tambah rekening
                        </Link>
                    ) : (
                        'Minta owner/admin menambahkan rekening'
                    )}{' '}
                    dulu.
                </div>
                {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
            </div>
        );
    }

    return (
        <div>
            <p className="text-sm font-medium text-slate-700">{label}</p>
            <div className={cx('mt-1 grid gap-2', banks.length > 1 && 'sm:grid-cols-2')}>
                {banks.map((b) => {
                    const active = value === b.id;
                    return (
                        <button
                            key={b.id}
                            type="button"
                            onClick={() => onChange(b.id)}
                            aria-pressed={active}
                            className={cx(
                                'flex items-center gap-3 rounded-lg border p-3 text-left transition',
                                active ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400' : 'border-slate-200 hover:bg-slate-50',
                            )}
                        >
                            <span
                                className={cx(
                                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                                    active ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-500',
                                )}
                            >
                                <Icon name="bank" className="h-5 w-5" />
                            </span>
                            <span className="min-w-0">
                                <span className="block text-sm font-semibold text-slate-900">
                                    {b.bank} <span className="font-mono font-medium text-slate-600">{b.number}</span>
                                </span>
                                <span className="block truncate text-xs text-slate-500">a.n. {b.holder}</span>
                            </span>
                            {active && <Icon name="check" className="ml-auto h-5 w-5 shrink-0 text-amber-600" />}
                        </button>
                    );
                })}
            </div>
            {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
        </div>
    );
}
