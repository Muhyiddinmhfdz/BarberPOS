import { ActiveSwitch, Highlight, StatusToggle, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import Icon from '../../components/Icon';
import { Field, Input, cx } from '../../components/ui';

const BANKS = ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'CIMB Niaga', 'Permata', 'BTN', 'Danamon', 'Jago', 'SeaBank'];

const TYPES = [
    { value: 'cash', label: 'Kas', icon: 'cash', hint: 'Uang tunai di laci kasir. Tanpa nomor rekening.' },
    { value: 'bank', label: 'Rekening bank', icon: 'bank', hint: 'Rekening outlet untuk QRIS, transfer & bayar via bank.' },
];

/** Saklar penggunaan akun (penjualan / pembelian). */
function UsageSwitch({ checked, onChange, title, description, error }) {
    return (
        <div>
            <label className="flex h-full cursor-pointer items-start justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3 hover:bg-slate-50">
                <span>
                    <span className="block text-sm font-medium text-slate-900">{title}</span>
                    <span className="text-xs text-slate-500">{description}</span>
                </span>
                <span className={cx('relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-emerald-500' : 'bg-slate-300')}>
                    <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
                    <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
                </span>
            </label>
            {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
        </div>
    );
}

const form = {
    defaults: (b) => ({
        type: b?.type ?? 'bank',
        bank_name: b?.bank_name ?? '',
        account_number: b?.account_number ?? '',
        account_holder: b?.account_holder ?? '',
        for_sales: b?.for_sales ?? true,
        for_purchases: b?.for_purchases ?? true,
        is_active: b?.is_active ?? true,
    }),
    fields: ({ data, setData, errors, firstInput }) => {
        const cash = data.type === 'cash';
        return (
            <>
                <div className="sm:col-span-2">
                    <p className="text-sm font-medium text-slate-700">Jenis akun</p>
                    <div className="mt-1 grid gap-2 sm:grid-cols-2">
                        {TYPES.map((t) => {
                            const active = data.type === t.value;
                            return (
                                <button
                                    key={t.value}
                                    type="button"
                                    onClick={() => setData('type', t.value)}
                                    aria-pressed={active}
                                    className={cx(
                                        'flex items-start gap-3 rounded-lg border p-3 text-left transition',
                                        active ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400' : 'border-slate-200 hover:bg-slate-50',
                                    )}
                                >
                                    <Icon name={t.icon} className={cx('mt-0.5 h-5 w-5', active ? 'text-amber-600' : 'text-slate-400')} />
                                    <span>
                                        <span className="block text-sm font-semibold text-slate-900">{t.label}</span>
                                        <span className="mt-0.5 block text-xs text-slate-500">{t.hint}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    {errors.type && <p className="mt-1.5 text-sm text-red-600">{errors.type}</p>}
                </div>

                {cash ? (
                    <Field label="Nama akun kas" error={errors.bank_name} hint="Mis. Kas, Kas Kecil." className="sm:col-span-2">
                        <Input ref={firstInput} value={data.bank_name} onChange={(e) => setData('bank_name', e.target.value)} maxLength={50} placeholder="Kas" required />
                    </Field>
                ) : (
                    <>
                        <Field label="Nama Bank" error={errors.bank_name} hint="Pilih dari daftar atau ketik sendiri.">
                            <Input
                                ref={firstInput}
                                list="bank-names"
                                value={data.bank_name}
                                onChange={(e) => setData('bank_name', e.target.value)}
                                maxLength={50}
                                placeholder="Mis. BCA"
                                required
                            />
                            <datalist id="bank-names">
                                {BANKS.map((b) => (
                                    <option key={b} value={b} />
                                ))}
                            </datalist>
                        </Field>
                        <Field label="Nomor Rekening" error={errors.account_number} hint="Spasi & tanda strip dibuang otomatis.">
                            <Input
                                inputMode="numeric"
                                value={data.account_number ?? ''}
                                onChange={(e) => setData('account_number', e.target.value)}
                                maxLength={40}
                                className="font-mono"
                                required
                            />
                        </Field>
                        <Field label="Atas Nama" error={errors.account_holder} className="sm:col-span-2">
                            <Input
                                value={data.account_holder ?? ''}
                                onChange={(e) => setData('account_holder', e.target.value)}
                                maxLength={100}
                                placeholder="Nama pemilik rekening"
                                required
                            />
                        </Field>
                    </>
                )}

                <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                    <UsageSwitch
                        checked={data.for_sales}
                        onChange={(v) => setData('for_sales', v)}
                        title="Untuk penjualan"
                        description={cash ? 'Menerima uang tunai dari penjualan.' : 'Bisa dipilih sebagai tujuan metode bayar QRIS / transfer.'}
                        error={errors.for_sales}
                    />
                    <UsageSwitch
                        checked={data.for_purchases}
                        onChange={(v) => setData('for_purchases', v)}
                        title="Untuk pembelian & pengeluaran"
                        description={cash ? 'Bisa dipilih untuk bayar tunai dari laci (saat kas terbuka).' : 'Bisa dipilih sebagai sumber dana bayar supplier & pengeluaran.'}
                        error={errors.for_purchases}
                    />
                </div>
                <ActiveSwitch data={data} setData={setData} errors={errors} label="Aktif" />
            </>
        );
    },
};

const Usage = ({ on, children }) => (
    <span
        className={cx(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
            on ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400 line-through',
        )}
    >
        {children}
    </span>
);

export default function Index(props) {
    return (
        <MasterIndex
            {...props}
            form={form}
            title="Kas & Bank"
            description="Akun kas & rekening outlet. Atur akun mana yang dipakai untuk penjualan dan untuk pembelian / pengeluaran."
            icon="bank"
            resource="bank-accounts"
            singular="Akun"
            defaultSort="bank_name"
            canToggle
            searchPlaceholder="Cari nama akun, bank, nomor rekening, atau atas nama..."
            filterControls={[statusFilter]}
            columns={[
                {
                    key: 'bank_name',
                    label: 'Akun',
                    sortable: true,
                    render: (b, ctx) => (
                        <div className="flex min-w-0 items-center gap-3">
                            <span
                                className={cx(
                                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                                    b.type === 'cash' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700',
                                )}
                            >
                                <Icon name={b.type === 'cash' ? 'cash' : 'bank'} className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                                <p className={ctx.trashed ? 'font-medium text-slate-500 line-through' : 'font-medium text-slate-900'}>
                                    <Highlight text={b.bank_name} query={ctx.search} />{' '}
                                    {b.account_number && (
                                        <span className="font-mono text-sm font-normal text-slate-600">
                                            <Highlight text={b.account_number} query={ctx.search} />
                                        </span>
                                    )}
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                    {b.type === 'cash' ? (
                                        'Kas tunai (laci kasir)'
                                    ) : (
                                        <>
                                            a.n. <Highlight text={b.account_holder} query={ctx.search} />
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>
                    ),
                },
                {
                    key: 'usage',
                    label: 'Dipakai untuk',
                    render: (b) => (
                        <div className="flex flex-wrap gap-1">
                            <Usage on={b.for_sales}>Penjualan</Usage>
                            <Usage on={b.for_purchases}>Pembelian</Usage>
                        </div>
                    ),
                },
                {
                    key: 'methods',
                    label: 'Metode bayar',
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
                            <span className="text-xs text-slate-400">-</span>
                        ),
                },
                { key: 'is_active', label: 'Status', render: (b, ctx) => <StatusToggle item={b} ctx={ctx} /> },
                updatedColumn,
            ]}
        />
    );
}
