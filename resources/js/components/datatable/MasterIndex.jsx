import { Link } from '@inertiajs/react';
import AppLayout from '../../layouts/AppLayout';
import Icon from '../Icon';
import DataTable from './DataTable';
import StatCards from './StatCards';

/** Halaman daftar data master: judul + tombol tambah + ringkasan + DataTable server-side. */
export default function MasterIndex({ title, description, icon, stats, ...table }) {
    return (
        <AppLayout
            title={title}
            header={
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        {icon && (
                            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                                <Icon name={icon} className="h-5 w-5" />
                            </span>
                        )}
                        <div>
                            <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
                            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
                        </div>
                    </div>
                    <Link
                        href={route(`${table.resource}.create`)}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
                    >
                        <Icon name="plus" className="h-4 w-4" /> Tambah {table.singular}
                    </Link>
                </div>
            }
        >
            <StatCards stats={stats} />
            <DataTable {...table} />
        </AppLayout>
    );
}
