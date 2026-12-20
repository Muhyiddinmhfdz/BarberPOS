import { useForm } from '@inertiajs/react';
import CrudForm from '../../components/crud/CrudForm';
import { Checkbox, Field, Input, Textarea } from '../../components/ui';

export default function Form({ item }) {
    const editing = item !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        name: item?.name ?? '',
        phone: item?.phone ?? '',
        email: item?.email ?? '',
        is_member: item?.is_member ?? false,
        notes: item?.notes ?? '',
    });

    const submit = (e) => {
        e.preventDefault();
        editing ? put(route('customers.update', item.id)) : post(route('customers.store'));
    };

    return (
        <CrudForm title={editing ? `Edit Pelanggan · ${item.name}` : 'Tambah Pelanggan'} resource="customers" onSubmit={submit} processing={processing}>
            <Field label="Nama" error={errors.name} className="sm:col-span-2">
                <Input value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={100} autoFocus required />
            </Field>
            <Field label="Nomor Telepon" error={errors.phone} hint="Unik per outlet, dipakai untuk mencari pelanggan di POS.">
                <Input type="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} placeholder="08xxxxxxxxxx" />
            </Field>
            <Field label="Email" error={errors.email}>
                <Input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} />
            </Field>
            <Field label="Catatan" error={errors.notes} className="sm:col-span-2">
                <Textarea rows={2} value={data.notes} onChange={(e) => setData('notes', e.target.value)} placeholder="Mis. suka model fade, alergi pomade tertentu" />
            </Field>
            <Field error={errors.is_member} className="sm:col-span-2">
                <label className="inline-flex items-center gap-2">
                    <Checkbox checked={data.is_member} onChange={(e) => setData('is_member', e.target.checked)} />
                    <span className="text-sm text-slate-700">Member</span>
                </label>
            </Field>
        </CrudForm>
    );
}
