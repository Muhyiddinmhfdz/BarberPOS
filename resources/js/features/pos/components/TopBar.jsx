import { Link } from '@inertiajs/react';
import Icon from '../../../components/Icon';
import { PrinterButton } from './PrinterModal';

export default function TopBar({ data, online, dashboardUrl, onReload, reloading, printer, onPrinter }) {
    return (
        <header className="flex h-16 shrink-0 items-center gap-3 bg-slate-900 px-4 text-white">
            <Link href={dashboardUrl} className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white">
                ← Dashboard
            </Link>

            <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase leading-none tracking-wider text-slate-400">Outlet aktif</p>
                <p className="truncate font-semibold">
                    {data.outlet.name} <span className="font-mono text-xs text-slate-400">{data.outlet.code}</span>
                </p>
            </div>

            <div className="ml-auto flex items-center gap-3">
                <PrinterButton printer={printer} onClick={onPrinter} />
                <button
                    type="button"
                    onClick={onReload}
                    disabled={reloading || !online}
                    title="Muat ulang katalog (harga, layanan, kapster, metode bayar)"
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-50"
                >
                    <Icon name="restore" className={`h-4 w-4 ${reloading ? 'animate-spin' : ''}`} />
                    <span className="hidden md:inline">{reloading ? 'Memuat…' : 'Muat ulang'}</span>
                </button>

                <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                        online ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/20 text-red-300'
                    }`}
                >
                    <span className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-red-400'}`} />
                    {online ? 'Online' : 'Offline'}
                </span>

                <div className="hidden text-right sm:block">
                    <p className="text-sm font-medium leading-tight">{data.user.name}</p>
                    <p className="text-xs text-slate-400">{data.role.label}</p>
                </div>
            </div>
        </header>
    );
}
