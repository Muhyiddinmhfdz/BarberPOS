import { Link } from '@inertiajs/react';
import AppLayout from '../../layouts/AppLayout';
import Icon from '../Icon';
import { Button, Card } from '../ui';

/** Kerangka halaman tambah/edit data master. */
export default function CrudForm({ title, resource, onSubmit, processing, children }) {
    return (
        <AppLayout title={title} header={
                <div>
                    <Link href={route(`${resource}.index`)} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
                        <Icon name="chevron-left" className="h-4 w-4" /> Kembali ke daftar
                    </Link>
                    <h1 className="mt-1 text-xl font-semibold text-slate-900">{title}</h1>
                </div>
            }>
            <Card className="max-w-3xl">
                <form onSubmit={onSubmit}>
                    <div className="grid gap-5 sm:grid-cols-2">{children}</div>
                    <div className="mt-6 flex items-center gap-3">
                        <Button type="submit" disabled={processing}>
                            Simpan
                        </Button>
                        <Link href={route(`${resource}.index`)} className="text-sm text-slate-600 hover:text-slate-900">
                            Batal
                        </Link>
                    </div>
                </form>
            </Card>
        </AppLayout>
    );
}
