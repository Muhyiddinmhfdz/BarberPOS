import Icon from '../Icon';
import { cx } from '../ui';

const ICONS = { cash_drawer: 'cash', other: 'bank' };
const HINTS = {
    cash_drawer: 'Uang diambil dari laci kasir. Mengurangi uang yang harus ada saat tutup kas.',
    other: 'Dibayar transfer atau uang owner. Tidak memengaruhi laci kasir.',
};

/** Pilih sumber dana (kas laci / di luar kas) sebagai dua kartu. */
export default function SourcePicker({ value, onChange, options, error }) {
    return (
        <div>
            <p className="text-sm font-medium text-slate-700">Dibayar dari</p>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
                {options.map((o) => (
                    <button
                        key={o.value}
                        type="button"
                        onClick={() => onChange(o.value)}
                        className={cx(
                            'flex items-start gap-3 rounded-lg border p-3 text-left transition',
                            value === o.value ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400' : 'border-slate-200 hover:bg-slate-50',
                        )}
                    >
                        <Icon name={ICONS[o.value] ?? 'wallet'} className={cx('mt-0.5 h-5 w-5', value === o.value ? 'text-amber-600' : 'text-slate-400')} />
                        <span>
                            <span className="block text-sm font-semibold text-slate-900">{o.label}</span>
                            <span className="mt-0.5 block text-xs text-slate-500">{HINTS[o.value]}</span>
                        </span>
                    </button>
                ))}
            </div>
            {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
        </div>
    );
}
