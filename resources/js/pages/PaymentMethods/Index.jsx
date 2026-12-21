import { Link } from '@inertiajs/react';
import { ActiveSwitch, StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import Icon from '../../components/Icon';
import { Field, Input, Select, cx } from '../../components/ui';
import { TYPE_STYLES } from '../../lib/paymentTypes';

const BANK_RULE = {
    cash: 'Tunai tidak memakai rekening.',
    qris: 'Opsional: rekening tempat dana QRIS masuk.',
    transfer: 'Wajib: rekening tujuan transfer pelanggan.',
};

function TypeBadge({ type, label }) {
    const style = TYPE_STYLES[type] ?? TYPE_STYLES.cash;
    return (
        <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', style.className)}>
            <Icon name={style.icon} className="h-3.5 w-3.5" /> {label}
        </span>
    );
}

/** Form dibuat di dalam komponen agar bisa memakai pilihan rekening & jenis dari server. */
function makeForm(types, bankAccounts) {
    return {
        defaults: (m) => ({
            name: m?.name ?? '',
            type: m?.type ?? 'cash',
            bank_account_id: m?.bank_account_id ?? '',
            is_active: m?.is_active ?? true,
        }),
        fields: ({ data, setData, errors, firstInput }) => (
            <>
                <Field label="Jenis" error={errors.type} className="sm:col-span-2">
                    <div className="mt-1 grid grid-cols-3 gap-2">
                        {types.map((t) => (
                            <button
                                key={t.value}
                                type="button"
                                onClick={() => {
                                    setData('type', t.value);
                                    if (t.value === 'cash') setData('bank_account_id', '');
                                }}
                                className={cx(
                                    'flex flex-col items-center gap-1 rounded-lg border px-3 py-3 text-sm font-semibold transition',
                                    data.type === t.value
                                        ? 'border-amber-400 bg-amber-50 text-slate-900 ring-2 ring-amber-200'
                                        : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                                )}
                            >
                                <Icon name={TYPE_STYLES[t.value]?.icon ?? 'wallet'} className="h-5 w-5" />
                                {t.label}
                            </button>
                        ))}
                    </div>
                </Field>
                <Field label="Nama yang tampil di POS" error={errors.name} className="sm:col-span-2">
                    <Input
                        ref={firstInput}
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        maxLength={50}
                        placeholder={data.type === 'transfer' ? 'Mis. Transfer BCA' : data.type === 'qris' ? 'Mis. QRIS' : 'Mis. Tunai'}
                        required
                    />
                </Field>
                {data.type !== 'cash' && (
                    <Field label="Rekening Bank" error={errors.bank_account_id} hint={BANK_RULE[data.type]} className="sm:col-span-2">
                        {bankAccounts.length ? (
                            <Select value={data.bank_account_id ?? ''} onChange={(e) => setData('bank_account_id', e.target.value)} className="mt-1 w-full">
                                <option value="">{data.type === 'transfer' ? '— Pilih rekening —' : '— Tanpa rekening —'}</option>
                                {bankAccounts.map((b) => (
                                    <option key={b.value} value={b.value}>
                                        {b.label}
                                    </option>
                                ))}
                            </Select>
                        ) : (
                            <p className="mt-1 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                                Belum ada rekening aktif untuk penjualan.{' '}
                                <Link href={route('bank-accounts.index')} className="font-semibold underline">
                                    Atur di Kas & Bank
                                </Link>
                                .
                            </p>
                        )}
                    </Field>
                )}
                <ActiveSwitch data={data} setData={setData} errors={errors} label="Aktif (muncul saat bayar di POS)" />
            </>
        ),
    };
}

export default function Index(props) {
    const { types, bankAccounts } = props;
    return (
        <MasterIndex
            {...props}
            form={makeForm(types, bankAccounts)}
            title="Metode Bayar"
            description="Pilihan pembayaran di POS. Satu transaksi bisa dibayar dengan beberapa metode (split)."
            icon="card"
            resource="payment-methods"
            singular="Metode Bayar"
            canToggle
            searchPlaceholder="Cari nama metode..."
            filterControls={[{ name: 'type', label: 'Jenis', options: types }, statusFilter]}
            columns={[
                { key: 'name', label: 'Metode', sortable: true, render: (m, ctx) => <TitleCell item={m} ctx={ctx} /> },
                { key: 'type', label: 'Jenis', sortable: true, render: (m) => <TypeBadge type={m.type} label={m.type_label} /> },
                {
                    key: 'bank_account',
                    label: 'Rekening',
                    hideOnMobile: true,
                    render: (m) =>
                        m.bank_account ? (
                            <span className={cx('text-sm', m.bank_account_deleted ? 'text-red-600 line-through' : 'text-slate-700')}>{m.bank_account}</span>
                        ) : (
                            <span className="text-xs text-slate-400">—</span>
                        ),
                },
                { key: 'is_active', label: 'Status', render: (m, ctx) => <StatusToggle item={m} ctx={ctx} /> },
                updatedColumn,
            ]}
        />
    );
}
