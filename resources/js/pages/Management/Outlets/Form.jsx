import { Link, useForm } from '@inertiajs/react';
import { Button, Card, Checkbox, Field, Input, InputError, Textarea } from '../../../components/ui';
import AppLayout from '../../../layouts/AppLayout';

/** Dipakai untuk tambah (outlet = null) dan edit outlet. */
export default function Form({ outlet }) {
    const editing = outlet !== null;

    const { data, setData, post, put, processing, errors } = useForm({
        name: outlet?.name ?? '',
        code: outlet?.code ?? '',
        address: outlet?.address ?? '',
        phone: outlet?.phone ?? '',
        email: outlet?.email ?? '',
        is_active: outlet?.is_active ?? true,
    });

    const submit = (e) => {
        e.preventDefault();
        editing ? put(route('management.outlets.update', outlet.id)) : post(route('management.outlets.store'));
    };

    const title = editing ? `Edit Outlet · ${outlet.name}` : 'Tambah Outlet';

    return (
        <AppLayout title={title} header={<h1 className="text-xl font-semibold text-slate-900">{title}</h1>}>
            <Card className="max-w-3xl">
                <form onSubmit={submit}>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <Field label="Nama Outlet" error={errors.name}>
                            <Input value={data.name} onChange={(e) => setData('name', e.target.value)} autoFocus required />
                        </Field>
                        <Field label="Kode Outlet" error={errors.code}>
                            <Input value={data.code} onChange={(e) => setData('code', e.target.value.toUpperCase())} className="font-mono uppercase" maxLength={20} required />
                        </Field>
                        <Field label="Alamat" error={errors.address} className="sm:col-span-2">
                            <Textarea rows={2} value={data.address} onChange={(e) => setData('address', e.target.value)} />
                        </Field>
                        <Field label="Nomor Telepon" error={errors.phone}>
                            <Input type="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} />
                        </Field>
                        <Field label="Email" error={errors.email}>
                            <Input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} />
                        </Field>
                        <div className="sm:col-span-2">
                            <label className="inline-flex items-center gap-2">
                                <Checkbox checked={data.is_active} onChange={(e) => setData('is_active', e.target.checked)} />
                                <span className="text-sm text-slate-700">Status aktif</span>
                            </label>
                            <InputError message={errors.is_active} />
                        </div>
                    </div>

                    <div className="mt-6 flex items-center gap-3">
                        <Button type="submit" disabled={processing}>
                            Simpan
                        </Button>
                        <Link href={route('management.outlets.index')} className="text-sm text-slate-600 hover:text-slate-900">
                            Batal
                        </Link>
                    </div>
                </form>
            </Card>
        </AppLayout>
    );
}
