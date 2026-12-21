import { ActiveSwitch, Highlight, StatusToggle, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import Icon from '../../components/Icon';
import { Field, Input } from '../../components/ui';

const BANKS = ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'CIMB Niaga', 'Permata', 'BTN', 'Danamon', 'Jago', 'SeaBank'];

const form = {
    defaults: (b) => ({
        bank_name: b?.bank_name ?? '',
        account_number: b?.account_number ?? '',
        account_holder: b?.account_holder ?? '',
        is_active: b?.is_active ?? true,
    }),
    fields: ({ data, setData, errors, firstInput }) => (
        <>
            <Field label="Nama Bank" error={errors.bank_name} hint="Pilih dari daftar atau ketik sendiri.">
                <Input ref={firstInput} list="bank-names" value={data.bank_name} onChange={(e) => setData('bank_name', e.target.value)} maxLength={50} placeholder="Mis. BCA" required />
                <datalist id="bank-names">
                    {BANKS.map((b) => (
                        <option key={b} value={b} />
                    ))}
                </datalist>
            </Field>
            <Field label="Nomor Rekening" error={errors.account_number} hint="Spasi & tanda strip dibuang otomatis.">
                <Input inputMode="numeric" value={data.account_number} onChange={(e) => setData('account_number', e.target.value)} maxLength={40} className="font-mono" required />
            </Field>
            <Field label="Atas Nama" error={errors.account_holder} className="sm:col-span-2">
                <Input value={data.account_holder} onChange={(e) => setData('account_holder', e.target.value)} maxLength={100} placeholder="Nama pemilik rekening" required />
            </Field>
            <ActiveSwitch data={data} setData={setData} errors={errors} label="Aktif (bisa dipilih di metode bayar)" />
        </>
    ),
};

export default function Index(props) {
    return (
        <MasterIndex
            {...props}
            form={form}
            title="Rekening Bank"
            description="Rekening tujuan pembayaran QRIS & transfer di outlet ini."
            icon="bank"
            resource="bank-accounts"
            singular="Rekening"
            defaultSort="bank_name"
            canToggle
            searchPlaceholder="Cari bank, nomor rekening, atau atas nama..."
            filterControls={[statusFilter]}
            columns={[
                {
                    key: 'bank_name',
                    label: 'Rekening',
                    sortable: true,
                    render: (b, ctx) => (
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                                <Icon name="bank" className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                                <p className={ctx.trashed ? 'font-medium text-slate-500 line-through' : 'font-medium text-slate-900'}>
                                    <Highlight text={b.bank_name} query={ctx.search} />{' '}
                                    <span className="font-mono text-sm font-normal text-slate-600">
                                        <Highlight text={b.account_number} query={ctx.search} />
                                    </span>
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                    a.n. <Highlight text={b.account_holder} query={ctx.search} />
                                </p>
                            </div>
                        </div>
                    ),
                },
                {
                    key: 'methods',
                    label: 'Dipakai di',
                    hideOnMobile: true,
                    render: (b) =>
                        b.methods.length ? (
                            <div className="flex flex-wrap gap-1">
                                {b.methods.map((m) => (
                                    <span key={m} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                                        {m}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <span className="text-xs text-slate-400">Belum dipakai</span>
                        ),
                },
                { key: 'is_active', label: 'Status', render: (b, ctx) => <StatusToggle item={b} ctx={ctx} /> },
                updatedColumn,
            ]}
        />
    );
}
