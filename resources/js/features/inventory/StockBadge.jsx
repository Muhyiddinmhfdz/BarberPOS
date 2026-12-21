import { cx } from '../../components/ui';
import { formatNumber } from '../../lib/format';

const STYLES = {
    ok: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    low: 'bg-amber-50 text-amber-800 ring-amber-200',
    out: 'bg-red-50 text-red-700 ring-red-200',
};
const LABELS = { ok: 'Aman', low: 'Menipis', out: 'Habis' };

/** Jumlah stok + status (Aman / Menipis / Habis). */
export default function StockBadge({ stock, status, showLabel = true, className }) {
    return (
        <span
            className={cx(
                'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ring-1 ring-inset',
                STYLES[status],
                className,
            )}
        >
            {formatNumber(stock)}
            {showLabel && <span className="font-medium opacity-80">· {stock < 0 ? 'Minus' : LABELS[status]}</span>}
        </span>
    );
}
