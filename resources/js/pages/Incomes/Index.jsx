import { Highlight } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import MoneyInput from '../../components/crud/MoneyInput';
import { DatePicker } from '../../components/DatePicker';
import LockedCash, { isCashLocked } from '../../components/form/LockedCash';
import SourcePicker, { defaultBank } from '../../components/form/SourcePicker';
import Icon from '../../components/Icon';
import { Field, Input, cx } from '../../components/ui';
import { datePresets, fullDate } from '../../lib/date';
import { formatRupiah } from '../../lib/format';

const KIND_STYLE = {
    capital: { icon: 'wallet', badge: 'bg-violet-50 text-violet-700' },
    other: { icon: 'arrow-down', badge: 'bg-emerald-50 text-emerald-700' },
};

/** Pilihan jenis pemasukan berupa kartu (modal tidak masuk laba, pendapatan lain masuk laba). */
function KindPicker({ value, onChange, kinds, error }) {
    return (
        <div>
            <p className="text-sm font-medium text-slate-700">Jenis pemasukan</p>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
                {kinds.map((k) => {
                    const active = value === k.value;
                    return (
                        <button
                            key={k.value}
                            type="button"
                            onClick={() => onChange(k.value)}
                            aria-pressed={active}
                            className={cx(
                                'flex items-start gap-3 rounded-lg border p-3 text-left transition',
                                active ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400' : 'border-slate-200 hover:bg-slate-50',
                            )}
                        >
                            <span
                                className={cx(
                                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                                    active ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-500',
                                )}
                            >
                                <Icon name={KIND_STYLE[k.value]?.icon ?? 'arrow-down'} className="h-5 w-5" />
                            </span>
                            <span className="min-w-0">
                                <span className="block text-sm font-semibold text-slate-900">{k.label}</span>
                                <span className="block text-xs text-slate-500">{k.hint}</span>
                            </span>
                        </button>
                    );
                })}
            </div>
            {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
        </div>
    );
}

export default function Index(props) {
    const { kinds, banks, today, cashOpenedAt } = props;

    const form = {
        defaults: (e) => ({
            received_on: e?.received_on ?? today,
            kind: e?.kind ?? 'capital',
            amount: e?.amount ?? '',
            description: e?.description ?? '',
            bank_account_id: e ? (banks.some((b) => b.id === e.bank_account_id) ? e.bank_account_id : null) : defaultBank(banks),
            // Kasnya sudah ditutup: nominal & akun hanya ditampilkan.
            locked: isCashLocked(e, cashOpenedAt) ? e.received_to_label : null,
            original_bank_account_id: e?.bank_account_id ?? null,
        }),
        fields: ({ data, setData, errors, firstInput }) => (
            <>
                <div className="sm:col-span-2">
                    <KindPicker value={data.kind} onChange={(v) => setData('kind', v)} kinds={kinds} error={errors.kind} />
                </div>
                <Field label="Tanggal" error={errors.received_on}>
                    <div className="mt-1">
                        <DatePicker value={data.received_on} onChange={(v) => setData('received_on', v ?? today)} max={today} today={today} clearable={false} />
                    </div>
                </Field>
                {!data.locked && (
                    <Field label="Nominal" error={errors.amount}>
                        <MoneyInput value={data.amount} onChange={(v) => setData('amount', v)} placeholder="0" required />
                    </Field>
                )}
                <Field label="Keterangan" error={errors.description} className="sm:col-span-2">
                    <Input
                        ref={firstInput}
                        value={data.description}
                        onChange={(e) => setData('description', e.target.value)}
                        maxLength={255}
                        placeholder={data.kind === 'capital' ? 'Mis. Modal awal usaha' : 'Mis. Sewa kursi kapster tamu'}
                        required
                    />
                </Field>
                {data.locked ? (
                    <LockedCash amount={data.amount} account={data.locked} errors={errors} />
                ) : (
                    <div className="sm:col-span-2">
                        <SourcePicker
                            value={data.bank_account_id}
                            onChange={(id) => setData('bank_account_id', id)}
                            banks={banks}
                            error={errors.bank_account_id}
                            keepId={data.original_bank_account_id}
                            label="Masuk ke"
                            incoming
                        />
                    </div>
                )}
            </>
        ),
    };

    return (
        <MasterIndex
            {...props}
            form={form}
            title="Pemasukan"
            description="Modal / setoran owner dan pendapatan di luar penjualan POS."
            icon="arrow-down"
            resource="incomes"
            singular="Pemasukan"
            addLabel="Catat Pemasukan"
            defaultSort="received_on"
            defaultDirection="desc"
            searchPlaceholder="Cari keterangan atau akun..."
            filterControls={[
                { type: 'daterange', from: 'from', to: 'to', label: 'Tanggal', presets: datePresets(today), max: today },
                { name: 'kind', label: 'Jenis', options: kinds.map((k) => ({ value: k.value, label: k.label })) },
                { name: 'bank', label: 'Akun', options: banks.map((b) => ({ value: b.id, label: b.label })) },
            ]}
            emptyText={{ title: 'Belum ada pemasukan', body: 'Catat modal awal atau pendapatan di luar penjualan POS di sini.' }}
            columns={[
                {
                    key: 'received_on',
                    label: 'Tanggal',
                    sortable: true,
                    className: 'whitespace-nowrap',
                    render: (e) => <span className="text-sm text-slate-700">{fullDate(e.received_on)}</span>,
                },
                {
                    key: 'description',
                    label: 'Keterangan',
                    render: (e, ctx) => (
                        <div className="min-w-0">
                            <p className={cx('truncate font-medium', ctx.trashed ? 'text-slate-500 line-through' : 'text-slate-900')}>
                                <Highlight text={e.description} query={ctx.search} />
                            </p>
                            <span className={cx('mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium', KIND_STYLE[e.kind]?.badge)}>{e.kind_label}</span>
                        </div>
                    ),
                },
                {
                    key: 'received_to',
                    label: 'Masuk ke',
                    hideOnMobile: true,
                    render: (e) => (
                        <span
                            className={cx(
                                'rounded-full px-2 py-0.5 text-xs font-medium',
                                e.received_to === 'cash_drawer' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700',
                            )}
                        >
                            {e.received_to_label}
                        </span>
                    ),
                },
                {
                    key: 'amount',
                    label: 'Nominal',
                    sortable: true,
                    align: 'right',
                    className: 'whitespace-nowrap font-semibold tabular-nums text-emerald-700',
                    render: (e) => `+ ${formatRupiah(e.amount)}`,
                },
                { key: 'user', label: 'Dicatat', hideOnMobile: true, render: (e) => <span className="text-sm text-slate-500">{e.user ?? '-'}</span> },
            ]}
        />
    );
}
