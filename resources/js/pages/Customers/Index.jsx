import { usePage } from '@inertiajs/react';
import CrudIndex from '../../components/crud/CrudIndex';

export default function Index(props) {
    const { can } = usePage().props;

    return (
        <CrudIndex
            {...props}
            title="Pelanggan"
            description="Data pelanggan & member outlet ini."
            resource="customers"
            singular="Pelanggan"
            searchPlaceholder="Cari nama / telepon / email..."
            canDelete={can['customers.delete']}
            columns={[
                {
                    label: 'Nama',
                    render: (c) => (
                        <>
                            <p className="font-medium text-slate-900">{c.name}</p>
                            {c.notes && <p className="line-clamp-1 text-xs text-slate-500">{c.notes}</p>}
                        </>
                    ),
                },
                {
                    label: 'Kontak',
                    render: (c) => (
                        <>
                            <p className="whitespace-nowrap">{c.phone || '-'}</p>
                            {c.email && <p className="text-xs text-slate-500">{c.email}</p>}
                        </>
                    ),
                },
                {
                    label: 'Tipe',
                    render: (c) =>
                        c.is_member ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Member</span>
                        ) : (
                            <span className="text-xs text-slate-500">Umum</span>
                        ),
                },
            ]}
        />
    );
}
