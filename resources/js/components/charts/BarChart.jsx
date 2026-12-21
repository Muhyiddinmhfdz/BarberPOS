import { useState } from 'react';
import { cx } from '../ui';

/**
 * Grafik batang sederhana tanpa library.
 * data: [{ key, label, value, title? }] — label ditampilkan di sumbu bawah (dijarangkan bila banyak).
 */
export default function BarChart({ data, format = (v) => v, height = 180, highlightLast = false, emptyText = 'Belum ada data.' }) {
    const [hover, setHover] = useState(null);
    const max = Math.max(0, ...data.map((d) => d.value));
    const every = Math.ceil(data.length / 10); // maks ±10 label sumbu
    const active = hover !== null ? data[hover] : null;

    if (!data.length) return <p className="py-8 text-center text-sm text-slate-500">{emptyText}</p>;

    return (
        <div>
            <div className="mb-2 h-5 text-xs text-slate-500">
                {active ? (
                    <span>
                        <span className="font-medium text-slate-700">{active.title ?? active.label}</span> ·{' '}
                        <span className="font-semibold tabular-nums text-slate-900">{format(active.value)}</span>
                    </span>
                ) : (
                    <span>Tertinggi: {format(max)}</span>
                )}
            </div>
            <div className="flex items-end gap-[3px] border-b border-slate-200" style={{ height }} onMouseLeave={() => setHover(null)}>
                {data.map((d, i) => {
                    const pct = max > 0 ? Math.max((d.value / max) * 100, d.value > 0 ? 2 : 0) : 0;
                    return (
                        <button
                            key={d.key ?? i}
                            type="button"
                            onMouseEnter={() => setHover(i)}
                            onFocus={() => setHover(i)}
                            className="group flex h-full min-w-0 flex-1 items-end focus:outline-none"
                            aria-label={`${d.title ?? d.label}: ${format(d.value)}`}
                        >
                            <span
                                className={cx(
                                    'block w-full rounded-t transition-colors',
                                    hover === i ? 'bg-amber-500' : highlightLast && i === data.length - 1 ? 'bg-amber-400' : 'bg-slate-800 group-hover:bg-amber-500',
                                    d.value === 0 && 'bg-slate-200',
                                )}
                                style={{ height: `${pct}%` }}
                            />
                        </button>
                    );
                })}
            </div>
            <div className="mt-1 flex gap-[3px] text-[10px] text-slate-400">
                {data.map((d, i) => (
                    <span key={d.key ?? i} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">
                        {i % every === 0 ? d.label : ''}
                    </span>
                ))}
            </div>
        </div>
    );
}

/** Batang horizontal untuk peringkat (kapster, layanan, metode bayar). */
export function RankBars({ rows, format = (v) => v, valueKey = 'value', labelKey = 'name', sub }) {
    const max = Math.max(0, ...rows.map((r) => r[valueKey]));
    return (
        <ul className="space-y-3">
            {rows.map((r, i) => (
                <li key={r.key ?? r[labelKey] ?? i}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate font-medium text-slate-800">{r[labelKey]}</span>
                        <span className="whitespace-nowrap font-semibold tabular-nums text-slate-900">{format(r[valueKey])}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-amber-400" style={{ width: `${max > 0 ? (r[valueKey] / max) * 100 : 0}%` }} />
                    </div>
                    {sub && <p className="mt-0.5 text-xs text-slate-500">{sub(r)}</p>}
                </li>
            ))}
        </ul>
    );
}
