import { router, usePage } from '@inertiajs/react';
import Icon from './Icon';
import { RoleBadge } from './ui';

/** Daftar outlet yang bisa diakses; klik = POST /outlets/switch/{id}. */
export default function OutletChoiceList({ choices }) {
    const { outlet: current } = usePage().props;

    return (
        <ul className="space-y-2">
            {choices.map((o) => {
                const active = current?.id === o.id;
                return (
                    <li key={o.id}>
                        <button
                            type="button"
                            onClick={() => router.post(route('outlets.switch', o.id))}
                            className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left transition ${
                                active ? 'border-amber-300 bg-amber-50' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                        >
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-amber-400">
                                <Icon name="store" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium text-slate-900">{o.name}</span>
                                <span className="block truncate text-xs text-slate-500">
                                    {o.code}
                                    {o.address ? ` · ${o.address}` : ''}
                                </span>
                            </span>
                            <RoleBadge role={o.role} />
                            {active && <Icon name="check" className="h-5 w-5 text-amber-600" />}
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
