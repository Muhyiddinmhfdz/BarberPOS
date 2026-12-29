import { router } from '@inertiajs/react';
import { useRef, useState } from 'react';
import Icon from '../../components/Icon';
import { toast } from '../../components/Toast';
import { Button, Field, Input, Textarea, cx } from '../../components/ui';
import { http } from '../../lib/http';
import { sanitize } from '../../lib/sanitize';
import AppLayout from '../../layouts/AppLayout';

const FIELDS = [
    'name',
    'address',
    'phone',
    'email',
    'receipt_header',
    'receipt_footer',
    'show_logo',
    'require_cash_session',
    'allow_negative_stock',
    'commission_base',
    'attendance_lat',
    'attendance_lng',
    'attendance_radius',
];
const pick = (s) => Object.fromEntries(FIELDS.map((k) => [k, s[k] ?? (typeof s[k] === 'boolean' ? false : '')]));

function Section({ icon, title, description, children }) {
    return (
        <section className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
            <div className="flex items-start gap-3 border-b border-slate-100 px-6 py-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <Icon name={icon} className="h-[18px] w-[18px]" />
                </span>
                <div>
                    <h2 className="font-semibold text-slate-900">{title}</h2>
                    <p className="text-sm text-slate-500">{description}</p>
                </div>
            </div>
            <div className="space-y-4 px-6 py-5">{children}</div>
        </section>
    );
}

function Switch({ checked, onChange, title, description }) {
    return (
        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3 hover:bg-slate-50">
            <span>
                <span className="block text-sm font-medium text-slate-900">{title}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
            </span>
            <span className={cx('relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-emerald-500' : 'bg-slate-300')}>
                <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
                <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
            </span>
        </label>
    );
}

/** Pratinjau struk (sama seperti struk di layar/printer). */
function ReceiptPreview({ data, logoUrl }) {
    return (
        <div className="mx-auto w-full max-w-[18rem] rounded-lg bg-white p-4 font-mono text-[11px] leading-relaxed text-slate-800 shadow-sm ring-1 ring-slate-200">
            <div className="text-center">
                {data.show_logo && logoUrl && <img src={logoUrl} alt="" className="mx-auto mb-2 max-h-14 object-contain grayscale" />}
                <p className="text-sm font-bold">{data.name || 'Nama outlet'}</p>
                {data.receipt_header && <p className="italic">{data.receipt_header}</p>}
                {data.address && <p className="whitespace-pre-line">{data.address}</p>}
                {data.phone && <p>Telp. {data.phone}</p>}
            </div>
            <div className="my-2 border-t border-dashed border-slate-300" />
            <div className="flex justify-between">
                <span>1 x Undercut</span>
                <span>40.000</span>
            </div>
            <div className="flex justify-between">
                <span>1 x Pomade</span>
                <span>85.000</span>
            </div>
            <div className="my-2 border-t border-dashed border-slate-300" />
            <div className="flex justify-between font-bold">
                <span>TOTAL</span>
                <span>125.000</span>
            </div>
            <div className="my-2 border-t border-dashed border-slate-300" />
            <p className="whitespace-pre-line text-center">{data.receipt_footer}</p>
        </div>
    );
}

export default function Edit({ settings: initial, commissionBases }) {
    const [saved, setSaved] = useState(() => pick(initial));
    const [data, setData] = useState(() => pick(initial));
    const [logoUrl, setLogoUrl] = useState(initial.logo_url);
    const [errors, setErrors] = useState({});
    const [processing, setProcessing] = useState(false);
    const [uploading, setUploading] = useState(false);
    const fileRef = useRef(null);

    const dirty = JSON.stringify(data) !== JSON.stringify(saved);
    const set = (key, value) => {
        setData((d) => ({ ...d, [key]: value }));
        setErrors((e) => ({ ...e, [key]: undefined }));
    };

    const save = async (e) => {
        e.preventDefault();
        if (processing) return;
        setProcessing(true);
        setErrors({});
        try {
            const res = await http.put(route('settings.update'), sanitize(data));
            setSaved(pick(res.data));
            setData(pick(res.data));
            toast.success(res.message);
            router.reload({ only: ['outlet', 'outlets'] }); // nama outlet di bar atas & sidebar
        } catch (err) {
            if (err.isValidation) setErrors(err.errors);
            toast.error(err.message);
        } finally {
            setProcessing(false);
        }
    };

    const upload = async (file) => {
        if (!file) return;
        if (file.size > 1024 * 1024) return toast.error('Ukuran logo maksimal 1 MB.');
        setUploading(true);
        try {
            const form = new FormData();
            form.append('logo', file);
            const res = await http.upload(route('settings.logo'), form);
            setLogoUrl(res.data.logo_url);
            toast.success(res.message);
        } catch (err) {
            toast.error(err.errors?.logo ?? err.message);
        } finally {
            setUploading(false);
            if (fileRef.current) fileRef.current.value = '';
        }
    };

    const [locating, setLocating] = useState(false);
    /** Isi titik absensi dari GPS perangkat yang sedang dipakai (sebaiknya dari tablet di outlet). */
    const useHere = () => {
        if (!navigator.geolocation || !window.isSecureContext) return toast.error('Lokasi hanya bisa dibaca lewat HTTPS (atau localhost) di perangkat ber-GPS.');
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (p) => {
                set('attendance_lat', p.coords.latitude.toFixed(6));
                set('attendance_lng', p.coords.longitude.toFixed(6));
                setLocating(false);
                toast.success(`Lokasi terbaca (akurasi ± ${Math.round(p.coords.accuracy)} m). Jangan lupa simpan.`);
            },
            (e) => {
                setLocating(false);
                toast.error(e.code === 1 ? 'Izin lokasi ditolak browser.' : 'Lokasi belum terbaca. Pastikan GPS menyala lalu coba lagi.');
            },
            { enableHighAccuracy: true, timeout: 20000 },
        );
    };

    const removeLogo = async () => {
        if (!window.confirm('Hapus logo outlet?')) return;
        setUploading(true);
        try {
            const res = await http.delete(route('settings.logo.destroy'));
            setLogoUrl(null);
            toast.success(res.message);
        } catch (err) {
            toast.error(err.message);
        } finally {
            setUploading(false);
        }
    };

    return (
        <AppLayout
            title="Setting"
            header={
                <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <Icon name="cog" className="h-5 w-5" />
                    </span>
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900">Setting Outlet</h1>
                        <p className="mt-0.5 text-sm text-slate-500">
                            Berlaku untuk <b className="text-slate-700">{saved.name}</b> ({initial.code}). Outlet lain punya setting sendiri.
                        </p>
                    </div>
                </div>
            }
        >
            <form onSubmit={save} noValidate className="grid gap-6 pb-24 lg:grid-cols-3 lg:items-start">
                <div className="space-y-6 lg:col-span-2">
                    <Section icon="store" title="Identitas outlet" description="Tampil di struk dan di seluruh aplikasi.">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Nama outlet" error={errors.name}>
                                <Input value={data.name} onChange={(e) => set('name', e.target.value)} maxLength={100} required />
                            </Field>
                            <Field label="Kode outlet" hint="Dipakai di nomor struk. Ubah lewat Management > Outlet.">
                                <Input value={initial.code} disabled />
                            </Field>
                            <Field label="Telepon" error={errors.phone}>
                                <Input type="tel" value={data.phone} onChange={(e) => set('phone', e.target.value)} maxLength={30} placeholder="0271-xxxxxx" />
                            </Field>
                            <Field label="Email" error={errors.email}>
                                <Input type="email" value={data.email} onChange={(e) => set('email', e.target.value)} maxLength={255} placeholder="Opsional" />
                            </Field>
                            <Field label="Alamat" error={errors.address} className="sm:col-span-2">
                                <Textarea rows={2} value={data.address} onChange={(e) => set('address', e.target.value)} maxLength={500} />
                            </Field>
                        </div>
                    </Section>

                    <Section icon="receipt" title="Struk" description="Logo, tagline, dan pesan penutup di struk.">
                        <div className="flex flex-wrap items-center gap-4">
                            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl bg-slate-50 ring-1 ring-slate-200">
                                {logoUrl ? (
                                    <img src={logoUrl} alt="Logo outlet" className="max-h-full max-w-full object-contain" />
                                ) : (
                                    <Icon name="image" className="h-8 w-8 text-slate-300" />
                                )}
                            </div>
                            <div className="space-y-2">
                                <div className="flex flex-wrap gap-2">
                                    <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={uploading}>
                                        {uploading ? 'Mengunggah…' : logoUrl ? 'Ganti logo' : 'Unggah logo'}
                                    </Button>
                                    {logoUrl && (
                                        <Button variant="secondary" onClick={removeLogo} disabled={uploading} className="text-red-600">
                                            Hapus
                                        </Button>
                                    )}
                                </div>
                                <p className="text-xs text-slate-500">
                                    PNG/JPG/WEBP, maks 1 MB. Logo tampil di struk layar & cetak browser (printer Bluetooth mencetak teks saja).
                                </p>
                                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
                            </div>
                        </div>
                        <Switch
                            checked={data.show_logo}
                            onChange={(v) => set('show_logo', v)}
                            title="Tampilkan logo di struk"
                            description="Matikan jika ingin struk hanya berisi teks."
                        />
                        <Field label="Tagline (di bawah nama outlet)" error={errors.receipt_header}>
                            <Input value={data.receipt_header} onChange={(e) => set('receipt_header', e.target.value)} maxLength={100} placeholder="Mis. Gentlemen's Barbershop" />
                        </Field>
                        <Field label="Pesan penutup" error={errors.receipt_footer} hint="Mis. ucapan terima kasih, akun Instagram, atau info promo.">
                            <Textarea rows={3} value={data.receipt_footer} onChange={(e) => set('receipt_footer', e.target.value)} maxLength={300} />
                        </Field>
                    </Section>

                    <Section icon="location" title="Absensi" description="Titik lokasi outlet: kapster hanya bisa absen (scan wajah) di sekitar titik ini.">
                        <div className="grid gap-4 sm:grid-cols-3">
                            <Field label="Latitude" error={errors.attendance_lat}>
                                <Input value={data.attendance_lat} onChange={(e) => set('attendance_lat', e.target.value)} inputMode="decimal" placeholder="-7.566600" />
                            </Field>
                            <Field label="Longitude" error={errors.attendance_lng}>
                                <Input value={data.attendance_lng} onChange={(e) => set('attendance_lng', e.target.value)} inputMode="decimal" placeholder="110.816600" />
                            </Field>
                            <Field label="Radius (meter)" error={errors.attendance_radius} hint="20 – 2000 m. Saran: 50–150 m.">
                                <Input type="number" min={20} max={2000} step={10} value={data.attendance_radius} onChange={(e) => set('attendance_radius', e.target.value)} />
                            </Field>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <Button variant="secondary" onClick={useHere} disabled={locating}>
                                <Icon name="location" className="h-4 w-4" /> {locating ? 'Membaca lokasi…' : 'Pakai lokasi perangkat ini'}
                            </Button>
                            {data.attendance_lat && data.attendance_lng && (
                                <a
                                    href={`https://www.google.com/maps?q=${encodeURIComponent(data.attendance_lat)},${encodeURIComponent(data.attendance_lng)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-sm font-semibold text-amber-700 hover:underline"
                                >
                                    Cek di Google Maps
                                </a>
                            )}
                        </div>
                        <p className="text-xs text-slate-500">
                            Tips: tekan "Pakai lokasi perangkat ini" dari tablet absen saat berada di outlet. Kosongkan latitude & longitude untuk menonaktifkan absen.
                        </p>
                    </Section>

                    <Section icon="shield" title="Aturan operasional" description="Mengatur perilaku layar kasir dan perhitungan.">
                        <Switch
                            checked={data.require_cash_session}
                            onChange={(v) => set('require_cash_session', v)}
                            title="Wajib buka kas sebelum transaksi"
                            description="Kasir harus mengisi modal awal setelah login dan sebelum bisa menerima pembayaran di POS."
                        />
                        <Switch
                            checked={data.allow_negative_stock}
                            onChange={(v) => set('allow_negative_stock', v)}
                            title="Boleh jual walau stok tercatat habis"
                            description="Nyalakan jika stok belum rapi dicatat. Matikan agar POS menolak penjualan melebihi stok."
                        />
                        <div>
                            <p className="text-sm font-medium text-slate-900">Dasar perhitungan komisi kapster</p>
                            <p className="text-xs text-slate-500">Berlaku untuk transaksi berikutnya. Transaksi lama tidak berubah.</p>
                            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                {commissionBases.map((b) => (
                                    <button
                                        key={b.value}
                                        type="button"
                                        onClick={() => set('commission_base', b.value)}
                                        className={cx(
                                            'rounded-lg border p-3 text-left text-sm transition',
                                            data.commission_base === b.value ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400' : 'border-slate-200 hover:bg-slate-50',
                                        )}
                                    >
                                        <span className="font-semibold text-slate-900">{b.value === 'net' ? 'Setelah diskon' : 'Harga normal'}</span>
                                        <span className="mt-0.5 block text-xs text-slate-500">
                                            {b.value === 'net'
                                                ? 'Undercut Rp 40.000 diskon Rp 10.000, komisi 40% = Rp 12.000.'
                                                : 'Undercut Rp 40.000 diskon Rp 10.000, komisi 40% = Rp 16.000 (diskon ditanggung outlet).'}
                                        </span>
                                    </button>
                                ))}
                            </div>
                            {errors.commission_base && <p className="mt-1.5 text-sm text-red-600">{errors.commission_base}</p>}
                        </div>
                    </Section>
                </div>

                <div className="lg:sticky lg:top-24">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Pratinjau struk</p>
                    <ReceiptPreview data={data} logoUrl={logoUrl} />
                </div>

                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:left-64">
                    <div className="mx-auto flex max-w-7xl items-center justify-end gap-3 sm:px-2 lg:px-4">
                        <span className="mr-auto text-sm text-slate-500">{dirty ? 'Ada perubahan yang belum disimpan.' : 'Semua perubahan sudah tersimpan.'}</span>
                        {dirty && (
                            <Button variant="secondary" onClick={() => (setData(saved), setErrors({}))}>
                                Batalkan
                            </Button>
                        )}
                        <Button type="submit" disabled={processing || !dirty}>
                            {processing ? 'Menyimpan…' : 'Simpan setting'}
                        </Button>
                    </div>
                </div>
            </form>
        </AppLayout>
    );
}
