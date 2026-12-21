import { Link, usePage } from '@inertiajs/react';
import Icon from '../Icon';
import { cx } from '../ui';

/** Akun awal: langsung terpilih bila hanya ada satu akun yang bisa dipakai. */
export const defaultBank = (banks) => {
    const usable = banks.filter((b) => b.available);
    return usable.length === 1 ? usable[0].id : null;
};

/**
 * Sumber dana uang keluar = salah satu akun di master Kas & Bank yang ditandai "untuk pembelian";
 * `incoming` = tujuan uang masuk (pemasukan), semua akun aktif.
 * banks = [{ id, type, bank, number, holder, label, available }] dari App\Support\FundSource::banks().
 * Akun kas tidak tersedia saat kas laci tutup (server juga menolak), kecuali `keepId` (catatan lama yang diedit).
 */
export default function SourcePicker({ value, onChange, banks, error, label = 'Dibayar dari', keepId = null, incoming = false }) {
    const { can } = usePage().props;

    if (!banks.length) {
        return (
            <div>
                <p className="text-sm font-medium text-slate-700">{label}</p>
                <div className="mt-1 rounded-lg border border-dashed border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-800">
                    {incoming ? 'Belum ada akun kas / bank aktif.' : 'Belum ada akun kas / bank untuk pembelian.'}{' '}
                    {can['bank-accounts'] ? (
                        <Link href={route('bank-accounts.index')} className="font-semibold underline">
                            Atur di Kas & Bank
                        </Link>
                    ) : (
                        'Minta owner/admin mengaturnya'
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
                    const locked = !b.available && b.id !== keepId;
                    const cash = b.type === 'cash';
                    return (
                        <button
                            key={b.id}
                            type="button"
                            disabled={locked}
                            onClick={() => onChange(b.id)}
                            aria-pressed={active}
                            className={cx(
                                'flex items-center gap-3 rounded-lg border p-3 text-left transition',
                                active ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400' : 'border-slate-200 hover:bg-slate-50',
                                locked && 'cursor-not-allowed bg-slate-50 opacity-70 hover:bg-slate-50',
                            )}
                        >
                            <span
                                className={cx(
                                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                                    active ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-500',
                                )}
                            >
                                <Icon name={cash ? 'cash' : 'bank'} className="h-5 w-5" />
                            </span>
                            <span className="min-w-0">
                                <span className="block text-sm font-semibold text-slate-900">
                                    {b.bank} {b.number && <span className="font-mono font-medium text-slate-600">{b.number}</span>}
                                </span>
                                {cash ? (
                                    locked ? (
                                        <span className="block text-xs font-medium text-red-600">Kas laci sedang tutup</span>
                                    ) : (
                                        <span className="block text-xs text-slate-500">{incoming ? 'Tunai masuk laci, menambah kas' : 'Tunai dari laci, memotong kas'}</span>
                                    )
                                ) : (
                                    <span className="block truncate text-xs text-slate-500">a.n. {b.holder}</span>
                                )}
                            </span>
                            {active && <Icon name="check" className="ml-auto h-5 w-5 shrink-0 text-amber-600" />}
                        </button>
                    );
                })}
            </div>
            {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
            {banks.some((b) => b.type === 'cash' && !b.available && b.id !== keepId) && (
                <p className="mt-1.5 text-xs text-slate-500">
                    {incoming ? 'Mau simpan tunai ke laci?' : 'Mau bayar tunai dari laci?'}{' '}
                    <Link href={route('cash.index')} className="font-semibold text-amber-700 hover:underline">
                        Buka kas
                    </Link>{' '}
                    dulu.
                </p>
            )}
        </div>
    );
}
