import { Link, useForm, usePage } from '@inertiajs/react';
import { Button, Field, Input, Textarea } from '../../components/ui';
import GuestLayout from '../../layouts/GuestLayout';

export default function CreateFirst() {
    const { auth } = usePage().props;
    const { data, setData, post, processing, errors } = useForm({ name: '', code: '', address: '', phone: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('outlets.store-first'));
    };

    return (
        <GuestLayout title="Buat Outlet Pertama">
            <h1 className="text-lg font-semibold text-slate-900">Buat outlet pertama Anda</h1>
            <p className="mb-5 mt-1 text-sm text-slate-500">
                Halo {auth.user.name}, satu langkah lagi. Anda akan menjadi <span className="font-medium">owner</span> outlet ini.
            </p>

            <form onSubmit={submit} className="space-y-4">
                <Field label="Nama Outlet" error={errors.name}>
                    <Input value={data.name} onChange={(e) => setData('name', e.target.value)} placeholder="Barber Karanganyar" autoFocus required />
                </Field>
                <Field label="Kode Outlet" error={errors.code} hint="Unik, huruf/angka, misalnya KRA001.">
                    <Input
                        value={data.code}
                        onChange={(e) => setData('code', e.target.value.toUpperCase())}
                        className="font-mono uppercase"
                        maxLength={20}
                        placeholder="KRA001"
                        required
                    />
                </Field>
                <Field label="Alamat" error={errors.address}>
                    <Textarea rows={2} value={data.address} onChange={(e) => setData('address', e.target.value)} />
                </Field>
                <Field label="Nomor Telepon" error={errors.phone}>
                    <Input type="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} placeholder="0812xxxxxxx" />
                </Field>

                <Button type="submit" className="w-full py-3" disabled={processing}>
                    Buat Outlet &amp; Lanjut ke Dashboard
                </Button>
            </form>

            <p className="mt-4 text-center">
                <Link href={route('logout')} method="post" as="button" className="text-sm text-slate-500 underline hover:text-slate-700">
                    Logout
                </Link>
            </p>
        </GuestLayout>
    );
}
