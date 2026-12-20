import { formatNumber } from '../../lib/format';
import { cx } from '../ui';

/**
 * Input Rupiah: tampil "25.000", nilai yang dikirim tetap angka bulat (25000).
 */
export default function MoneyInput({ value, onChange, className, ...props }) {
    const display = value === '' || value === null || value === undefined ? '' : formatNumber(value);

    const handle = (e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 12);
        onChange(digits === '' ? '' : Number(digits));
    };

    return (
        <div className={cx('relative mt-1', className)}>
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-sm text-slate-500">Rp</span>
            <input
                {...props}
                type="text"
                inputMode="numeric"
                value={display}
                onChange={handle}
                className="block w-full rounded-lg border-slate-300 pl-10 tabular-nums shadow-sm focus:border-amber-500 focus:ring-amber-500"
            />
        </div>
    );
}
