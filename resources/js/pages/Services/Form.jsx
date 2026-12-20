import { useForm } from '@inertiajs/react';
import CrudForm from '../../components/crud/CrudForm';
import MoneyInput from '../../components/crud/MoneyInput';
import { Checkbox, Field, Input, Textarea } from '../../components/ui';

export default function Form({ item }) {
    const editing = item !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        name: item?.name ?? '',
        price: item?.price ?? '',
        duration_minutes: item?.duration_minutes ?? '',
        description: item?.description ?? '',
        is_active: item?.is_active ?? true,
    });

    const submit = (e) => {
        e.preventDefault();
        editing ? put(route('services.update', item.id)) : post(route('services.store'));
    };

    return (
        <CrudForm title={editing ? `Edit Layanan · ${item.name}` : 'Tambah Layanan'} resource="services" onSubmit={submit} processing={processing}>
            <Field label="Nama Layanan" error={errors.name} className="sm:col-span-2">
                <Input value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={100} autoFocus required />
            </Field>
            <Field label="Harga" error={errors.price}>
                <MoneyInput value={data.price} onChange={(v) => setData('price', v)} required />
            </Field>
            <Field label="Durasi (menit)" error={errors.duration_minutes} hint="Opsional, untuk estimasi antrian.">
                <Input type="number" min={1} max={600} value={data.duration_minutes} onChange={(e) => setData('duration_minutes', e.target.value)} />
            </Field>
            <Field label="Deskripsi" error={errors.description} className="sm:col-span-2">
                <Textarea rows={2} value={data.description} onChange={(e) => setData('description', e.target.value)} />
            </Field>
            <Field error={errors.is_active} className="sm:col-span-2">
                <label className="inline-flex items-center gap-2">
                    <Checkbox checked={data.is_active} onChange={(e) => setData('is_active', e.target.checked)} />
                    <span className="text-sm text-slate-700">Aktif (tampil di POS)</span>
                </label>
            </Field>
        </CrudForm>
    );
}
