import { Link, useForm } from '@inertiajs/react';
import Icon from '../../../components/Icon';
import { Button, Card, Checkbox, Field, Input, InputError, Select } from '../../../components/ui';
import AppLayout from '../../../layouts/AppLayout';

/**
 * Tambah (user = null) / edit user beserta akses outletnya.
 * access dikirim sebagai { [outletId]: { enabled, role } } sesuai OutletUserRequest.
 */
export default function Form({ user, canEditIdentity, ownedOutlets, access, roles }) {
    const editing = user !== null;

    const { data, setData, post, put, processing, errors } = useForm({
        name: user?.name ?? '',
        username: user?.username ?? '',
        email: user?.email ?? '',
        password: '',
        password_confirmation: '',
        access: Object.fromEntries(
            ownedOutlets.map((o) => [o.id, { enabled: o.id in access, role: access[o.id] ?? 'cashier' }]),
        ),
    });

    const setAccess = (outletId, changes) => setData('access', { ...data.access, [outletId]: { ...data.access[outletId], ...changes } });

    const submit = (e) => {
        e.preventDefault();
        editing ? put(route('management.users.update', user.id)) : post(route('management.users.store'));
    };

    const title = editing ? `Edit User · ${user.name}` : 'Tambah User';

    return (
        <AppLayout title={title} header={<h1 className="text-xl font-semibold text-slate-900">{title}</h1>}>
            <form onSubmit={submit} className="max-w-3xl space-y-6">
                <Card>
                    <h2 className="text-base font-semibold text-slate-900">Data akun</h2>

                    {canEditIdentity ? (
                        <div className="mt-4 grid gap-5 sm:grid-cols-2">
                            <Field label="Nama" error={errors.name}>
                                <Input name="name" value={data.name} onChange={(e) => setData('name', e.target.value)} required />
                            </Field>
                            <Field label="Username (untuk login)" error={errors.username}>
                                <Input name="username" value={data.username} onChange={(e) => setData('username', e.target.value)} autoCapitalize="none" spellCheck={false} required />
                            </Field>
                            <Field label="Email" error={errors.email}>
                                <Input name="email" type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} required />
                            </Field>
                            <div className="hidden sm:block" />
                            <Field label={editing ? 'Password baru (kosongkan jika tidak diubah)' : 'Password'} error={errors.password}>
                                <Input type="password" value={data.password} onChange={(e) => setData('password', e.target.value)} autoComplete="new-password" required={!editing} />
                            </Field>
                            <Field label="Konfirmasi password">
                                <Input type="password" value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} autoComplete="new-password" />
                            </Field>
                        </div>
                    ) : (
                        <div className="mt-4 text-sm">
                            <p className="font-medium text-slate-900">{user.name}</p>
                            <p className="text-slate-500">
                                @{user.username} · {user.email}
                            </p>
                            <p className="mt-3 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                                <Icon name="lock" className="h-4 w-4" />
                                User ini juga terdaftar di outlet yang bukan milik Anda, sehingga data akunnya hanya bisa diubah oleh user itu sendiri.
                            </p>
                        </div>
                    )}
                </Card>

                <Card>
                    <h2 className="text-base font-semibold text-slate-900">Akses outlet</h2>
                    <p className="mt-0.5 text-sm text-slate-500">Centang outlet yang boleh diakses dan pilih role-nya. Hanya outlet milik Anda yang ditampilkan.</p>
                    <InputError message={errors.access} />

                    <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
                        {ownedOutlets.map((o) => {
                            const row = data.access[o.id];
                            return (
                                <div key={o.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                                    <label className="flex min-w-0 flex-1 items-center gap-3">
                                        <Checkbox checked={row.enabled} onChange={(e) => setAccess(o.id, { enabled: e.target.checked })} />
                                        <span className="min-w-0">
                                            <span className="block truncate font-medium text-slate-800">{o.name}</span>
                                            <span className="block font-mono text-xs text-slate-500">{o.code}</span>
                                        </span>
                                    </label>
                                    <Select value={row.role} disabled={!row.enabled} onChange={(e) => setAccess(o.id, { role: e.target.value })}>
                                        {Object.entries(roles).map(([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ))}
                                    </Select>
                                    <InputError message={errors[`access.${o.id}.role`]} className="w-full" />
                                </div>
                            );
                        })}
                    </div>
                </Card>

                <div className="flex items-center gap-3">
                    <Button type="submit" disabled={processing}>
                        Simpan
                    </Button>
                    <Link href={route('management.users.index')} className="text-sm text-slate-600 hover:text-slate-900">
                        Batal
                    </Link>
                </div>
            </form>
        </AppLayout>
    );
}
