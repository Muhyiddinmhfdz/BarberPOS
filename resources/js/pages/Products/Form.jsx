import { useForm } from '@inertiajs/react';
import CrudForm from '../../components/crud/CrudForm';
import MoneyInput from '../../components/crud/MoneyInput';
import { Checkbox, Field, Input, Textarea } from '../../components/ui';

export default function Form({ item }) {
    const editing = item !== null;
    const { data, setData, post, put, processing, errors } = useForm({
        name: item?.name ?? '',
        price: item?.price ?? '',
        description: item?.description ?? '',
        is_active: item?.is_active ?? true,
    });

    const submit = (e) => {
        e.preventDefault();
        editing ? put(route('products.update', item.id)) : post(route('products.store'));
    };

    return (
        <CrudForm title={editing ? `Edit Produk · ${item.name}` : 'Tambah Produk'} resource="products" onSubmit={submit} processing={processing}>
            <Field label="Nama Produk" error={errors.name}>
                <Input value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={100} autoFocus required />
            </Field>
            <Field label="Harga Jual" error={errors.price}>
                <MoneyInput value={data.price} onChange={(v) => setData('price', v)} required />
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
