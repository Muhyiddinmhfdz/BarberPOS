import { Link, router, usePage } from '@inertiajs/react';
import Icon from '../../../components/Icon';
import { InputError, StatusBadge } from '../../../components/ui';
import AppLayout from '../../../layouts/AppLayout';

export default function Index({ outlets }) {
    const { outlet: current, errors } = usePage().props;

    const toggle = (o) => {
        if (confirm(`${o.is_active ? 'Nonaktifkan' : 'Aktifkan'} outlet ${o.name}?`)) {
            router.patch(route('management.outlets.toggle', o.id), {}, { preserveScroll: true });
        }
    };

    return (
        <AppLayout
            title="Management Outlet"
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900">Outlet</h1>
                        <p className="mt-0.5 text-sm text-slate-500">Semua outlet yang Anda miliki sebagai owner.</p>
                    </div>
                    <Link href={route('management.outlets.create')} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                        <Icon name="plus" className="h-4 w-4" /> Tambah Outlet
                    </Link>
                </div>
            }
        >
            <InputError message={errors.is_active} className="mb-4 rounded-lg bg-red-50 px-4 py-3" />

            <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="px-4 py-3">Outlet</th>
                                <th className="px-4 py-3">Kontak</th>
                                <th className="px-4 py-3">User</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {outlets.map((o) => {
                                const isCurrent = current?.id === o.id;
                                return (
                                    <tr key={o.id} className={isCurrent ? 'bg-amber-50/50' : ''}>
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-slate-900">
                                                {o.name} {isCurrent && <span className="ml-1 text-xs font-normal text-amber-700">(aktif)</span>}
                                            </p>
                                            <p className="font-mono text-xs text-slate-500">{o.code}</p>
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">
                                            <p>{o.phone || '-'}</p>
                                            <p className="text-xs text-slate-500">{o.email}</p>
                                        </td>
                                        <td className="px-4 py-3 tabular-nums">{o.users_count}</td>
                                        <td className="px-4 py-3">
                                            <StatusBadge active={o.is_active} />
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3 text-right">
                                            <Link href={route('management.outlets.edit', o.id)} className="font-medium text-slate-700 hover:text-slate-900">
                                                Edit
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() => toggle(o)}
                                                className={`ml-3 font-medium ${o.is_active ? 'text-red-600 hover:text-red-800' : 'text-emerald-600 hover:text-emerald-800'}`}
                                            >
                                                {o.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                            {outlets.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                                        Belum ada outlet.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
