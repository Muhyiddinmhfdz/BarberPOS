import { Link } from '@inertiajs/react';
import Icon from '../../../components/Icon';
import { PrinterButton } from './PrinterModal';

export default function TopBar({ data, online, dashboardUrl, onReload, reloading, printer, onPrinter }) {
    return (
        <header className="shrink-0 bg-slate-900 pt-[env(safe-area-inset-top)] text-white">
            <div className="flex h-14 items-center gap-1 px-2 sm:gap-3 sm:px-4 md:h-16">
                <Link
                    href={dashboardUrl}
                    aria-label="Kembali ke dashboard"
                    className="flex h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white sm:px-3"
                >
                    <Icon name="chevron-left" className="h-5 w-5" /> <span className="hidden md:inline">Dashboard</span>
                </Link>

                <div className="min-w-0 flex-1">
                    <p className="hidden text-[10px] font-semibold uppercase leading-none tracking-wider text-slate-400 sm:block">Outlet aktif</p>
                    <p className="truncate text-sm font-semibold sm:text-base">
                        {data.outlet.name} <span className="hidden font-mono text-xs text-slate-400 sm:inline">{data.outlet.code}</span>
                    </p>
                </div>

                <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                    <PrinterButton printer={printer} onClick={onPrinter} />
                    <button
                        type="button"
                        onClick={onReload}
                        disabled={reloading || !online}
                        title="Muat ulang katalog (harga, layanan, kapster, metode bayar)"
                        aria-label="Muat ulang katalog"
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-50"
                    >
                        <Icon name="restore" className={`h-4 w-4 ${reloading ? 'animate-spin' : ''}`} />
                        <span className="hidden lg:inline">{reloading ? 'Memuat…' : 'Muat ulang'}</span>
                    </button>

                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold sm:px-3 ${
                            online ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/20 text-red-300'
                        }`}
                    >
                        <span className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-red-400'}`} />
                        {online ? 'Online' : 'Offline'}
                    </span>

                    <div className="hidden text-right lg:block">
                        <p className="text-sm font-medium leading-tight">{data.user.name}</p>
                        <p className="text-xs text-slate-400">{data.role.label}</p>
                    </div>
                </div>
            </div>
        </header>
    );
}
