import { Link, usePage } from '@inertiajs/react';
import Icon from '../components/Icon';
import { Card, RoleBadge } from '../components/ui';
import AppLayout from '../layouts/AppLayout';

export default function Dashboard({ account, outletDetail, outletCount, memberCount }) {
    const { role, can } = usePage().props;

    const stats = [
        { label: 'Transaksi', value: '0', icon: 'receipt' },
        { label: 'Pelanggan', value: '0', icon: 'users' },
        ...(can.reports
            ? [
                  { label: 'Pendapatan', value: 'Rp 0', icon: 'wallet' },
                  { label: 'Kapster bertugas', value: '0', icon: 'scissors' },
              ]
            : []),
    ];

    return (
        <AppLayout
            title="Dashboard"
            header={
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900">Selamat datang, {account.name}</h1>
                        <p className="mt-0.5 text-sm text-slate-500">
                            Anda sedang bekerja di <span className="font-medium text-slate-700">{outletDetail.name}</span>.
                        </p>
                    </div>
                    <RoleBadge role={role} className="text-sm" />
                </div>
            }
        >
            <div className="grid gap-6 lg:grid-cols-3">
                <Card>
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">Akun</h2>
                    <dl className="mt-4 space-y-3 text-sm">
                        <Row label="Nama">{account.name}</Row>
                        <Row label="Username">{account.username}</Row>
                        <Row label="Email">{account.email}</Row>
                        <Row label="Role">
                            <RoleBadge role={role} />
                        </Row>
                        <Row label="Akun dibuat">{account.created_at}</Row>
                    </dl>
                </Card>

                <Card className="lg:col-span-2">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">Outlet aktif</h2>
                            <p className="mt-3 text-2xl font-semibold text-slate-900">{outletDetail.name}</p>
                            <p className="font-mono text-sm text-slate-500">{outletDetail.code}</p>
                        </div>
                        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                            <Icon name="store" className="h-6 w-6" />
                        </span>
                    </div>
                    <dl className="mt-5 grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
                        <Info icon="pin">{outletDetail.address || 'Alamat belum diisi'}</Info>
                        <Info icon="phone">{outletDetail.phone || '-'}</Info>
                        <Info icon="users">{memberCount} user aktif di outlet ini</Info>
                        <Info icon="store">Akses ke {outletCount} outlet</Info>
                    </dl>
                </Card>
            </div>

            <section className="mt-6">
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">Ringkasan hari ini · {outletDetail.name}</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {stats.map((s) => (
                        <div key={s.label} className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                            <div className="flex items-center justify-between text-slate-500">
                                <span className="text-sm">{s.label}</span>
                                <Icon name={s.icon} className="h-5 w-5 text-slate-400" />
                            </div>
                            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">{s.value}</p>
                        </div>
                    ))}
                </div>
                <p className="mt-3 text-xs text-slate-400">Statistik akan terisi setelah modul transaksi dibuat. Semua angka dihitung hanya untuk outlet aktif.</p>
            </section>

            {can.pos && (
                <Link href={route('modules.pos')} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-800">
                    <Icon name="pos" className="h-5 w-5 text-amber-400" /> Buka POS
                </Link>
            )}
        </AppLayout>
    );
}

function Row({ label, children }) {
    return (
        <div className="flex justify-between gap-4">
            <dt className="text-slate-500">{label}</dt>
            <dd className="truncate text-right font-medium">{children}</dd>
        </div>
    );
}

function Info({ icon, children }) {
    return (
        <div className="flex items-start gap-2">
            <Icon name={icon} className="mt-0.5 h-4 w-4 text-slate-400" />
            {children}
        </div>
    );
}
