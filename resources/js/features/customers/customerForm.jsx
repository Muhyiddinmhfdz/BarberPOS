import Icon from '../../components/Icon';
import { Checkbox, Field, Input, Textarea } from '../../components/ui';

/** Isian form pelanggan, dipakai di halaman Pelanggan dan di POS (tambah cepat). */
const customerForm = {
    defaults: (c) => ({
        name: c?.name ?? '',
        phone: c?.phone ?? '',
        email: c?.email ?? '',
        is_member: c?.is_member ?? false,
        notes: c?.notes ?? '',
    }),
    fields: ({ data, setData, errors, firstInput }) => (
        <>
            <Field label="Nama" error={errors.name} className="sm:col-span-2">
                <Input ref={firstInput} value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={100} required />
            </Field>
            <Field label="Nomor Telepon" error={errors.phone} hint="Unik per outlet, dipakai untuk mencari pelanggan di POS.">
                <Input type="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} placeholder="08xxxxxxxxxx" />
            </Field>
            <Field label="Email" error={errors.email}>
                <Input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} placeholder="Opsional" />
            </Field>
            <Field label="Catatan" error={errors.notes} className="sm:col-span-2">
                <Textarea rows={2} value={data.notes} onChange={(e) => setData('notes', e.target.value)} placeholder="Mis. suka model fade, alergi pomade tertentu" />
            </Field>
            <Field error={errors.is_member} className="sm:col-span-2">
                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3 hover:bg-slate-50">
                    <span>
                        <span className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                            <Icon name="star" className="h-4 w-4 text-amber-500" /> Member
                        </span>
                        <span className="text-xs text-slate-500">Tandai pelanggan tetap / member outlet.</span>
                    </span>
                    <Checkbox checked={data.is_member} onChange={(e) => setData('is_member', e.target.checked)} className="h-5 w-5" />
                </label>
            </Field>
        </>
    ),
};

export default customerForm;
