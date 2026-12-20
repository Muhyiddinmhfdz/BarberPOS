import { useForm } from '@inertiajs/react';
import CrudForm from '../../components/crud/CrudForm';
import { Checkbox, Field, Input } from '../../components/ui';

export default function Form({ item }) {
    const editing = item !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        name: item?.name ?? '',
        phone: item?.phone ?? '',
        commission_percent: item?.commission_percent ?? 0,
        is_active: item?.is_active ?? true,
    });

    const submit = (e) => {
        e.preventDefault();
        editing ? put(route('barbers.update', item.id)) : post(route('barbers.store'));
    };

    return (
        <CrudForm title={editing ? `Edit Barber · ${item.name}` : 'Tambah Barber'} resource="barbers" onSubmit={submit} processing={processing}>
            <Field label="Nama Barber" error={errors.name}>
                <Input value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={100} autoFocus required />
            </Field>
            <Field label="Nomor Telepon" error={errors.phone}>
                <Input type="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} placeholder="08xxxxxxxxxx" />
            </Field>
            <Field label="Komisi (%)" error={errors.commission_percent} hint="Persentase dari harga layanan yang dikerjakan.">
                <div className="relative">
                    <Input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        value={data.commission_percent}
                        onChange={(e) => setData('commission_percent', e.target.value)}
                        className="pr-8"
                        required
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 pt-1 text-sm text-slate-500">%</span>
                </div>
            </Field>
            <Field error={errors.is_active} className="sm:col-span-2">
                <label className="inline-flex items-center gap-2">
                    <Checkbox checked={data.is_active} onChange={(e) => setData('is_active', e.target.checked)} />
                    <span className="text-sm text-slate-700">Aktif (bisa dipilih di POS)</span>
                </label>
            </Field>
        </CrudForm>
    );
}
