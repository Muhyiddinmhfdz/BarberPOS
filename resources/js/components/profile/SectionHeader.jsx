import Icon from '../Icon';
import { cx } from '../ui';

/** Judul kartu di halaman profil: ikon + judul + keterangan. */
export function SectionHeader({ icon, title, description, tone = 'slate' }) {
    const tones = {
        slate: 'bg-slate-100 text-slate-600',
        red: 'bg-red-100 text-red-600',
    };

    return (
        <div className="flex items-start gap-3">
            <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', tones[tone])}>
                <Icon name={icon} className="h-[18px] w-[18px]" />
            </span>
            <div>
                <h2 className="text-base font-semibold text-slate-900">{title}</h2>
                {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
            </div>
        </div>
    );
}
