import { Link } from '@inertiajs/react';
import { useEffect } from 'react';
import Icon from '../Icon';
import { Select, cx } from '../ui';

const ICONS = { cash_drawer: 'cash', bank: 'bank', owner: 'user' };
const HINTS = {
    cash_drawer: 'Uang tunai diambil dari laci kasir. Mengurangi uang yang harus ada saat tutup kas.',
    bank: 'Transfer dari rekening outlet. Tidak memengaruhi laci kasir.',
    owner: 'Dibayar pakai uang pribadi owner. Tidak memengaruhi laci kasir.',
};

/** Sumber dana awal yang masuk akal: kas laci bila kas terbuka, lalu rekening bank, lalu uang owner. */
export function defaultSource(funding, prefer = 'cash_drawer') {
    if (prefer === 'cash_drawer' && funding.cash_open) return { paid_from: 'cash_drawer', bank_account_id: null };
    if (funding.banks.length) return { paid_from: 'bank', bank_account_id: funding.banks.length === 1 ? funding.banks[0].id : null };
    return { paid_from: 'owner', bank_account_id: null };
}

/**
 * Pilih sumber dana uang keluar: Kas laci / Transfer rekening bank (pilih rekening) / Uang owner.
 * Kas laci tidak bisa dipilih bila kas sedang tutup (server juga menolak), kecuali catatan lama yang memang dari kas laci.
 * funding = { sources, banks: [{id, label}], cash_open } dari App\Support\FundSource::options().
 */
export default function SourcePicker({ value, bankAccountId, onChange, funding, errors = {}, lockedCash = false }) {
    const banks = funding.banks;
    const cashDisabled = !funding.cash_open && !lockedCash;

    // Satu rekening saja → langsung terpilih.
    useEffect(() => {
        if (value === 'bank' && !bankAccountId && banks.length === 1) onChange('bank', banks[0].id);
    }, [value]);

    const disabledReason = (v) => {
        if (v === 'cash_drawer' && cashDisabled) return 'Kas sedang tutup. Buka kas dulu di menu Kas.';
        if (v === 'bank' && !banks.length) return 'Belum ada rekening bank aktif.';
        return null;
    };

    return (
        <div>
            <p className="text-sm font-medium text-slate-700">Dibayar dari</p>
            <div className="mt-1 grid gap-2 sm:grid-cols-3">
                {funding.sources.map((o) => {
                    const reason = disabledReason(o.value);
                    const active = value === o.value;
                    return (
                        <button
                            key={o.value}
                            type="button"
                            disabled={!!reason}
                            onClick={() => onChange(o.value, o.value === 'bank' ? (bankAccountId ?? (banks.length === 1 ? banks[0].id : null)) : null)}
                            className={cx(
                                'flex items-start gap-2.5 rounded-lg border p-3 text-left transition',
                                active ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400' : 'border-slate-200 hover:bg-slate-50',
                                reason && 'cursor-not-allowed bg-slate-50 opacity-60 hover:bg-slate-50',
                            )}
                        >
                            <Icon name={ICONS[o.value] ?? 'wallet'} className={cx('mt-0.5 h-5 w-5 shrink-0', active ? 'text-amber-600' : 'text-slate-400')} />
                            <span>
                                <span className="block text-sm font-semibold text-slate-900">{o.label}</span>
                                <span className={cx('mt-0.5 block text-xs', reason ? 'font-medium text-red-600' : 'text-slate-500')}>{reason ?? HINTS[o.value]}</span>
                            </span>
                        </button>
                    );
                })}
            </div>
            {errors.paid_from && <p className="mt-1.5 text-sm text-red-600">{errors.paid_from}</p>}
            {cashDisabled && (
                <p className="mt-1.5 text-xs text-slate-500">
                    Mau bayar tunai dari laci?{' '}
                    <Link href={route('cash.index')} className="font-semibold text-amber-700 hover:underline">
                        Buka kas
                    </Link>{' '}
                    dulu.
                </p>
            )}

            {value === 'bank' && banks.length > 0 && (
                <div className="mt-3">
                    <label className="text-sm font-medium text-slate-700">Rekening yang dipakai</label>
                    <Select value={bankAccountId ?? ''} onChange={(e) => onChange('bank', e.target.value ? Number(e.target.value) : null)} className="mt-1 block w-full py-2.5">
                        <option value="">Pilih rekening...</option>
                        {banks.map((b) => (
                            <option key={b.id} value={b.id}>
                                {b.label}
                            </option>
                        ))}
                    </Select>
                    {errors.bank_account_id && <p className="mt-1 text-sm text-red-600">{errors.bank_account_id}</p>}
                </div>
            )}
        </div>
    );
}
