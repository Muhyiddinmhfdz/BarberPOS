import { usePage } from '@inertiajs/react';
import Icon from '../../components/Icon';
import { RoleBadge, cx } from '../../components/ui';
import DeleteUserForm from '../../components/profile/DeleteUserForm';
import UpdatePasswordForm from '../../components/profile/UpdatePasswordForm';
import UpdateProfileInformationForm from '../../components/profile/UpdateProfileInformationForm';
import { fullDate } from '../../lib/date';
import AppLayout from '../../layouts/AppLayout';

const ROLE_VALUE = { Owner: 'owner', Admin: 'admin', Kasir: 'cashier', Cashier: 'cashier' };

/** Kartu ringkasan di kiri: avatar, nama, role di outlet aktif, daftar akses outlet. */
function ProfileSummary({ memberSince }) {
    const { auth, role, outlet, outlets } = usePage().props;
    const user = auth.user;
    const initials = user.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('');

    return (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
            <div className="h-20 bg-gradient-to-br from-slate-900 via-slate-800 to-amber-700" />
            <div className="-mt-10 px-6 pb-6">
                <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-amber-400 text-2xl font-bold text-slate-900 shadow-md ring-4 ring-white">
                    {initials}
                </span>
                <h2 className="mt-3 truncate text-lg font-semibold text-slate-900">{user.name}</h2>
                <p className="truncate text-sm text-slate-500">@{user.username}</p>
                {role && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <RoleBadge role={role} />
                        {outlet && <span>di {outlet.name}</span>}
                    </div>
                )}

                <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
                    <div className="flex items-center gap-3">
                        <Icon name="mail" className="h-4 w-4 text-slate-400" />
                        <dd className="truncate text-slate-700">{user.email}</dd>
                    </div>
                    {memberSince && (
                        <div className="flex items-center gap-3">
                            <Icon name="calendar" className="h-4 w-4 text-slate-400" />
                            <dd className="text-slate-700">Bergabung {fullDate(memberSince)}</dd>
                        </div>
                    )}
                </dl>

                {outlets.length > 0 && (
                    <div className="mt-5 border-t border-slate-100 pt-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Akses outlet ({outlets.length})</p>
                        <ul className="mt-2 space-y-1.5">
                            {outlets.map((o) => (
                                <li
                                    key={o.id}
                                    className={cx(
                                        'flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm',
                                        o.id === outlet?.id ? 'bg-amber-50 ring-1 ring-amber-200' : 'bg-slate-50',
                                    )}
                                >
                                    <span className="flex min-w-0 items-center gap-2">
                                        <Icon name="store" className="h-4 w-4 text-slate-400" />
                                        <span className="min-w-0">
                                            <span className="block truncate font-medium text-slate-800">{o.name}</span>
                                            <span className="block font-mono text-[11px] text-slate-400">{o.code}</span>
                                        </span>
                                    </span>
                                    <RoleBadge role={{ value: ROLE_VALUE[o.role] ?? 'cashier', label: o.role }} />
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function Edit({ mustVerifyEmail, status, memberSince, deleteBlock }) {
    return (
        <AppLayout
            title="Profil Saya"
            header={
                <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <Icon name="user" className="h-5 w-5" />
                    </span>
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900">Profil Saya</h1>
                        <p className="mt-0.5 text-sm text-slate-500">Kelola data akun, username untuk login, dan password Anda.</p>
                    </div>
                </div>
            }
        >
            <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
                <div className="lg:sticky lg:top-24">
                    <ProfileSummary memberSince={memberSince} />
                </div>
                <div className="space-y-6 lg:col-span-2">
                    <UpdateProfileInformationForm mustVerifyEmail={mustVerifyEmail} status={status} />
                    <UpdatePasswordForm />
                    <DeleteUserForm deleteBlock={deleteBlock} />
                </div>
            </div>
        </AppLayout>
    );
}
