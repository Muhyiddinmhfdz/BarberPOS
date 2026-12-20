import { cx } from '../ui';

const TONES = {
    slate: 'bg-slate-900',
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-400',
    sky: 'bg-sky-500',
};

/** Ringkasan angka di atas tabel (dihitung server untuk outlet aktif). */
export default function StatCards({ stats }) {
    if (!stats?.length) return null;

    return (
        <div className={cx('mb-6 grid grid-cols-2 gap-3', stats.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
            {stats.map((s) => (
                <div key={s.label} className="relative overflow-hidden rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                    <span className={cx('absolute inset-y-0 left-0 w-1', TONES[s.tone] ?? TONES.slate)} />
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{s.label}</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{s.value}</p>
                    {s.hint && <p className="mt-0.5 text-xs text-slate-500">{s.hint}</p>}
                </div>
            ))}
        </div>
    );
}
