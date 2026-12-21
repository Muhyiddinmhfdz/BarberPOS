import { cx } from '../../../components/ui';
import { formatNumber } from '../../../lib/format';

/** Input diskon dengan pilihan Rp / %. Nilai disimpan apa adanya (string), dihitung di lib/cart. */
export default function DiscountInput({ type, value, onChange, error, size = 'md', autoFocus = false }) {
    const display = type === 'amount' && value !== '' ? formatNumber(String(value).replace(/\D/g, '')) : value;

    const handle = (e) => {
        const raw = e.target.value;
        onChange({ type, value: type === 'amount' ? raw.replace(/\D/g, '').slice(0, 12) : raw.replace(/[^\d.,]/g, '').slice(0, 6) });
    };

    return (
        <div>
            <div className={cx('flex overflow-hidden rounded-lg border bg-white', error ? 'border-red-400' : 'border-slate-300', size === 'sm' && 'text-sm')}>
                <div className="flex shrink-0 border-r border-slate-200 bg-slate-50 p-0.5">
                    {[
                        ['amount', 'Rp'],
                        ['percent', '%'],
                    ].map(([t, label]) => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => onChange({ type: t, value: '' })}
                            className={cx('rounded-md px-2.5 font-semibold', type === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700')}
                            aria-pressed={type === t}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <input
                    type="text"
                    inputMode={type === 'amount' ? 'numeric' : 'decimal'}
                    value={display}
                    onChange={handle}
                    autoFocus={autoFocus}
                    placeholder="0"
                    className={cx('w-full min-w-0 border-0 text-right tabular-nums focus:ring-0', size === 'sm' ? 'py-1.5 text-sm' : 'py-2')}
                    aria-label={type === 'amount' ? 'Diskon rupiah' : 'Diskon persen'}
                />
            </div>
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
    );
}
