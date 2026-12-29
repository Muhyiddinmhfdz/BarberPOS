import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import Dropdown from '../components/Dropdown';
import Flash from '../components/Flash';
import { Toaster } from '../components/Toast';
import Icon from '../components/Icon';
import { InstallButton, UpdateBanner } from '../components/PwaPrompts';
import OfflineAgent from '../features/offline/OfflineAgent';
import { useLogout } from '../features/offline/useLogout';

/**
 * Layout utama setelah login.
 * Desktop: sidebar kiri. Mobile/tablet: sidebar menjadi drawer.
 * Header: pemilih outlet aktif + menu user (Profile, Logout).
 */
export default function AppLayout({ title, header, children }) {
    const [drawerOpen, setDrawerOpen] = useState(false);

    // Tutup drawer setiap kali pindah halaman.
    useEffect(() => router.on('navigate', () => setDrawerOpen(false)), []);

    return (
        <div className="min-h-full bg-slate-50">
            <Toaster />
            <Head title={title} />

            {drawerOpen && <div className="fixed inset-0 z-40 bg-slate-900/60 lg:hidden" onClick={() => setDrawerOpen(false)} />}

            <aside
                className={`fixed inset-y-0 left-0 z-50 w-64 transform print:hidden bg-slate-900 transition-transform duration-200 lg:translate-x-0 ${
                    drawerOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <Sidebar onClose={() => setDrawerOpen(false)} />
            </aside>

            <div className="lg:pl-64 print:pl-0">
                <UpdateBanner />
                <header className="sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center gap-3 border-b border-slate-200 bg-white/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur print:hidden sm:px-6">
                    <button type="button" onClick={() => setDrawerOpen(true)} className="-ml-1 rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Buka menu">
                        <Icon name="menu" />
                    </button>
                    <OutletSwitcher />
                    <div className="ml-auto">
                        <UserMenu />
                    </div>
                </header>

                {header && (
                    <div className="border-b border-slate-200 bg-white">
                        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">{header}</div>
                    </div>
                )}

                <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                    <Flash />
                    <OfflineAgent />
                    {children}
                </main>
            </div>
        </div>
    );
}

function Sidebar({ onClose }) {
    const { menu, can, outlet } = usePage().props;

    const link = (active) =>
        `flex items-center gap-3 rounded-lg px-3 py-[7px] text-sm font-medium transition ${
            active ? 'bg-amber-400/10 text-amber-300' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
        }`;

    const isActive = (m) => [m.active].flat().some((pattern) => route().current(pattern));
    const groups = [
        { key: 'main', label: null },
        { key: 'master', label: 'Data Master' },
        { key: 'finance', label: 'Stok & Keuangan' },
    ].map((g) => ({ ...g, items: menu.filter((m) => m.section === g.key) }));
    const systemMenu = menu.filter((m) => m.section === 'system');
    const heading = 'px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-slate-500';

    return (
        <div className="flex h-full flex-col pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
            <div className="flex h-16 items-center justify-between px-5">
                <Link href={route('dashboard')} className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-400 text-slate-900">
                        <Icon name="scissors" />
                    </span>
                    <span className="text-lg font-bold tracking-tight text-white">
                        Barber<span className="text-amber-400">POS</span>
                    </span>
                </Link>
                <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden" aria-label="Tutup menu">
                    <Icon name="x" />
                </button>
            </div>

            <nav className="sidebar-scroll flex-1 space-y-0.5 overflow-y-auto px-3 pb-4 pt-1">
                <Link href={route('dashboard')} className={link(route().current('dashboard'))}>
                    <Icon name="home" /> Dashboard
                </Link>

                {groups.map(
                    (g) =>
                        g.items.length > 0 && (
                            <div key={g.key} className="space-y-0.5">
                                {g.label && <p className={heading}>{g.label}</p>}
                                {g.items.map((m) => (
                                    <Link key={m.key} href={route(m.route)} className={link(isActive(m))}>
                                        <Icon name={m.icon} /> {m.label}
                                    </Link>
                                ))}
                            </div>
                        ),
                )}

                {(can['manage.outlets'] || can['manage.users'] || systemMenu.length > 0) && (
                    <>
                        <p className={heading}>{can['manage.outlets'] || can['manage.users'] ? 'Management' : 'Sistem'}</p>
                        {can['manage.outlets'] && (
                            <Link href={route('management.outlets.index')} className={link(route().current('management.outlets.*'))}>
                                <Icon name="store" /> Outlet
                            </Link>
                        )}
                        {can['manage.users'] && (
                            <Link href={route('management.users.index')} className={link(route().current('management.users.*'))}>
                                <Icon name="user-cog" /> User
                            </Link>
                        )}
                        {systemMenu.map((m) => (
                            <Link key={m.key} href={route(m.route)} className={link(isActive(m))}>
                                <Icon name={m.icon} /> {m.label}
                            </Link>
                        ))}
                    </>
                )}
            </nav>

            {outlet && (
                <div className="flex items-center gap-2 border-t border-slate-800 px-5 py-3 text-xs text-slate-400">
                    <Icon name="store" className="h-4 w-4 shrink-0 text-slate-500" />
                    <span className="min-w-0 truncate font-medium text-slate-200">{outlet.name}</span>
                    <span className="ml-auto font-mono text-slate-500">{outlet.code}</span>
                </div>
            )}
        </div>
    );
}

function OutletSwitcher() {
    const { outlet, outlets, can } = usePage().props;

    if (!outlet) {
        return (
            <Link href={route('outlets.select')} className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600">
                Pilih outlet
            </Link>
        );
    }

    // POST + CSRF otomatis oleh Inertia; backend memvalidasi akses (403 jika tidak berhak).
    const switchTo = (id) => router.post(route('outlets.switch', id));

    return (
        <Dropdown
            align="left"
            width="w-72"
            trigger={
                <button
                    type="button"
                    className="flex max-w-[14rem] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left shadow-sm hover:border-slate-300 sm:max-w-xs"
                >
                    <Icon name="store" className="h-4 w-4 text-amber-500" />
                    <span className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase leading-none tracking-wider text-slate-400">Outlet aktif</span>
                        <span className="block truncate text-sm font-semibold text-slate-800">{outlet.name}</span>
                    </span>
                    <Icon name="chevron-down" className="h-4 w-4 text-slate-400" />
                </button>
            }
        >
            <p className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Pindah outlet</p>
            {outlets.map((o) => {
                const active = o.id === outlet.id;
                return (
                    <button
                        key={o.id}
                        type="button"
                        disabled={active}
                        onClick={() => switchTo(o.id)}
                        className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-slate-50 disabled:cursor-default disabled:bg-amber-50"
                    >
                        <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-slate-800">{o.name}</span>
                            <span className="block text-xs text-slate-500">
                                {o.code} · {o.role}
                            </span>
                        </span>
                        {active && <Icon name="check" className="h-4 w-4 text-amber-600" />}
                    </button>
                );
            })}
            <div className="mt-1 border-t border-slate-100">
                <Link href={route('outlets.index')} className="block px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
                    Lihat semua outlet saya
                </Link>
                {can['manage.outlets'] && (
                    <Link href={route('management.outlets.index')} className="block px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
                        Kelola outlet
                    </Link>
                )}
            </div>
        </Dropdown>
    );
}

function UserMenu() {
    const { auth, role } = usePage().props;
    const logout = useLogout();

    return (
        <Dropdown
            trigger={
                <button type="button" className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold uppercase text-white">
                        {auth.user.name.charAt(0)}
                    </span>
                    <span className="hidden text-left sm:block">
                        <span className="block max-w-[10rem] truncate font-medium text-slate-800">{auth.user.name}</span>
                        {role && <span className="block text-xs text-slate-500">{role.label}</span>}
                    </span>
                    <Icon name="chevron-down" className="h-4 w-4 text-slate-400" />
                </button>
            }
        >
            <div className="border-b border-slate-100 px-4 py-2">
                <p className="truncate text-sm font-medium text-slate-800">{auth.user.name}</p>
                <p className="truncate text-xs text-slate-500">@{auth.user.username}</p>
            </div>
            <Link href={route('profile.edit')} className="flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
                <Icon name="user" className="h-4 w-4" /> Profile
            </Link>
            <InstallButton className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50" />
            <button type="button" onClick={logout} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 hover:bg-slate-50">
                <Icon name="logout" className="h-4 w-4" /> Logout
            </button>
        </Dropdown>
    );
}
