import { ActiveSwitch } from '../../components/datatable/cells';
import { Field, Input, Textarea } from '../../components/ui';

/** Form supplier: dipakai di halaman Supplier dan tombol + di modal Pembelian. */
export const supplierForm = {
    defaults: (s) => ({
        name: s?.name ?? '',
        phone: s?.phone ?? '',
        address: s?.address ?? '',
        notes: s?.notes ?? '',
        is_active: s?.is_active ?? true,
    }),
    fields: ({ data, setData, errors, firstInput }) => (
        <>
            <Field label="Nama Supplier" error={errors.name}>
                <Input ref={firstInput} value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={100} placeholder="Mis. Toko Barber Supply" required />
            </Field>
            <Field label="Nomor Telepon / WA" error={errors.phone}>
                <Input type="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} placeholder="08xxxxxxxxxx" />
            </Field>
            <Field label="Alamat" error={errors.address} className="sm:col-span-2">
                <Textarea rows={2} value={data.address} onChange={(e) => setData('address', e.target.value)} placeholder="Opsional" />
            </Field>
            <Field label="Catatan" error={errors.notes} className="sm:col-span-2">
                <Textarea rows={2} value={data.notes} onChange={(e) => setData('notes', e.target.value)} placeholder="Mis. minimal order, rekening, jam buka" />
            </Field>
            <ActiveSwitch data={data} setData={setData} errors={errors} label="Aktif (bisa dipilih saat pembelian)" />
        </>
    ),
};
