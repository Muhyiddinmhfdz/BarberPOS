import { Link, router, usePage } from '@inertiajs/react';
import Icon from '../../../components/Icon';
import Pagination from '../../../components/Pagination';
import { InputError, RoleBadge, StatusBadge } from '../../../components/ui';
import AppLayout from '../../../layouts/AppLayout';

export default function Index({ users }) {
    const { outlet, errors } = usePage().props;

    const toggle = (u) => router.patch(route('management.users.toggle', u.id), {}, { preserveScroll: true });

    const remove = (u) => {
        if (confirm(`Hapus akses ${u.name} dari ${outlet.name}? Akun user tidak dihapus.`)) {
            router.delete(route('management.users.destroy', u.id), { preserveScroll: true });
        }
    };

    return (
        <AppLayout
            title="Management User"
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900">User</h1>
                        <p className="mt-0.5 text-sm text-slate-500">
                            User yang memiliki akses ke <span className="font-medium text-slate-700">{outlet.name}</span>.
                        </p>
                    </div>
                    <Link href={route('management.users.create')} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                        <Icon name="plus" className="h-4 w-4" /> Tambah User
                    </Link>
                </div>
            }
        >
            <InputError message={errors.access} className="mb-4 rounded-lg bg-red-50 px-4 py-3" />

            <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="px-4 py-3">User</th>
                                <th className="px-4 py-3">Role di outlet ini</th>
                                <th className="px-4 py-3">Akses outlet (milik Anda)</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {users.data.map((u) => (
                                <tr key={u.id}>
                                    <td className="px-4 py-3">
                                        <p className="font-medium text-slate-900">
                                            {u.name} {u.is_self && <span className="text-xs font-normal text-slate-400">(Anda)</span>}
                                        </p>
                                        <p className="text-xs text-slate-500">
                                            @{u.username} · {u.email}
                                        </p>
                                    </td>
                                    <td className="px-4 py-3">
                                        <RoleBadge role={u.role} />
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex flex-wrap gap-1">
                                            {u.access.map((a) => (
                                                <span key={a.code} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                                                    {a.code} · {a.role}
                                                </span>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge active={u.is_active} />
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-right">
                                        {!u.is_self && (
                                            <>
                                                <Link href={route('management.users.edit', u.id)} className="font-medium text-slate-700 hover:text-slate-900">
                                                    Edit
                                                </Link>
                                                <button type="button" onClick={() => toggle(u)} className="ml-3 font-medium text-amber-700 hover:text-amber-900">
                                                    {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                                </button>
                                                <button type="button" onClick={() => remove(u)} className="ml-3 font-medium text-red-600 hover:text-red-800">
                                                    Hapus akses
                                                </button>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <Pagination links={users.links} />
        </AppLayout>
    );
}
