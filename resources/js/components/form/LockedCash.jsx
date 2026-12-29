import { formatRupiah } from '../../lib/format';
import Icon from '../Icon';
import { InputError } from '../ui';

/** Uangnya sudah dihitung di kas yang ditutup (aturan yang sama dengan FundSource::ensureUnlocked di server). */
export const isCashLocked = (item, cashOpenedAt) =>
    Boolean(item?.cash_at && item.bank_account_id && (!cashOpenedAt || new Date(item.cash_at) < new Date(cashOpenedAt)));

/** Pengganti isian nominal & akun kalau kasnya sudah ditutup. */
export default function LockedCash({ amount, account, errors }) {
    return (
        <div className="sm:col-span-2">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                    <Icon name="lock" className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                    <p className="font-semibold tabular-nums text-slate-900">
                        {formatRupiah(amount)} <span className="font-normal text-slate-500">· {account}</span>
                    </p>
                    <p className="text-xs text-slate-500">Kasnya sudah ditutup, jadi nominal dan akun dikunci. Kalau salah, hapus lalu catat ulang saat kas buka.</p>
                </div>
            </div>
            <InputError message={errors.amount ?? errors.bank_account_id} />
        </div>
    );
}
