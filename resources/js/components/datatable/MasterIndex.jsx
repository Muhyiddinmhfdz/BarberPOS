import { useEffect, useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import Icon from '../Icon';
import DataTable from './DataTable';
import FormModal from './FormModal';
import StatCards from './StatCards';

/**
 * Halaman daftar data master: judul + tombol tambah + ringkasan + DataTable server-side,
 * dengan tambah/edit lewat modal (tanpa pindah halaman).
 *
 * form: { defaults: (item|null) => data, fields: (form) => JSX }
 * headerActions: tombol/link tambahan di kanan judul (mis. ke halaman kategori).
 * addLabel: teks tombol tambah (default "Tambah {singular}").
 */
export default function MasterIndex({ title, description, icon, stats, form, headerActions, addLabel, children, ...table }) {
    // undefined = modal tertutup, null = tambah baru, object = edit baris itu
    const [editing, setEditing] = useState(undefined);
    const open = editing !== undefined;

    // Tekan "n" untuk tambah data baru (kalau tidak sedang mengetik).
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'n' && !open && !e.metaKey && !e.ctrlKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
                e.preventDefault();
                setEditing(null);
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [open]);

    return (
        <AppLayout
            title={title}
            header={
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        {icon && (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                                <Icon name={icon} className="h-5 w-5" />
                            </span>
                        )}
                        <div>
                            <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
                            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {headerActions}
                        <button
                            type="button"
                            onClick={() => setEditing(null)}
                            title='Tambah (tekan "n")'
                            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
                        >
                            <Icon name="plus" className="h-4 w-4" /> {addLabel ?? `Tambah ${table.singular}`}
                        </button>
                    </div>
                </div>
            }
        >
            <StatCards stats={stats} />
            {children}
            <DataTable {...table} onCreate={() => setEditing(null)} onEdit={setEditing} />
            <FormModal
                show={open}
                item={editing ?? null}
                resource={table.resource}
                singular={table.singular}
                defaults={form.defaults}
                fields={form.fields}
                onClose={() => setEditing(undefined)}
            />
        </AppLayout>
    );
}
