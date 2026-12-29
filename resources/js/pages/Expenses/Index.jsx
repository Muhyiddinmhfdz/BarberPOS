import { Link } from '@inertiajs/react';
import { Highlight } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import MoneyInput from '../../components/crud/MoneyInput';
import { DatePicker } from '../../components/DatePicker';
import LockedCash, { isCashLocked } from '../../components/form/LockedCash';
import SourcePicker, { defaultBank } from '../../components/form/SourcePicker';
import Icon from '../../components/Icon';
import { Field, Input, Select, cx } from '../../components/ui';
import { datePresets, fullDate } from '../../lib/date';
import { formatRupiah } from '../../lib/format';

export default function Index(props) {
    const { categories, banks, today, cashOpenedAt } = props;

    const form = {
        defaults: (e) => ({
            spent_on: e?.spent_on ?? today,
            expense_category_id: e?.expense_category_id ?? '',
            amount: e?.amount ?? '',
            description: e?.description ?? '',
            // Catatan lama tanpa akun (uang owner / di luar kas) harus dipilihkan akun saat diedit.
            bank_account_id: e ? (banks.some((b) => b.id === e.bank_account_id) ? e.bank_account_id : null) : defaultBank(banks),
            // Kasnya sudah ditutup: nominal & akun hanya ditampilkan.
            locked: isCashLocked(e, cashOpenedAt) ? e.paid_from_label : null,
            original_bank_account_id: e?.bank_account_id ?? null,
        }),
        fields: ({ data, setData, errors, firstInput }) => (
            <>
                <Field label="Tanggal" error={errors.spent_on}>
                    <div className="mt-1">
                        <DatePicker value={data.spent_on} onChange={(v) => setData('spent_on', v ?? today)} max={today} today={today} clearable={false} />
                    </div>
                </Field>
                <Field label="Kategori" error={errors.expense_category_id}>
                    <Select value={data.expense_category_id} onChange={(e) => setData('expense_category_id', e.target.value)} className="mt-1 block w-full py-2.5">
                        <option value="">Pilih kategori...</option>
                        {categories
                            .filter((c) => c.is_active || c.id === Number(data.expense_category_id))
                            .map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                    </Select>
                </Field>
                <Field label="Keterangan" error={errors.description} className="sm:col-span-2">
                    <Input
                        ref={firstInput}
                        value={data.description}
                        onChange={(e) => setData('description', e.target.value)}
                        maxLength={255}
                        placeholder="Mis. Token listrik Desember"
                        required
                    />
                </Field>
                {data.locked ? (
                    <LockedCash amount={data.amount} account={data.locked} errors={errors} />
                ) : (
                    <>
                        <Field label="Nominal" error={errors.amount} className="sm:col-span-2">
                            <MoneyInput value={data.amount} onChange={(v) => setData('amount', v)} placeholder="0" required />
                        </Field>
                        <div className="sm:col-span-2">
                            <SourcePicker
                                value={data.bank_account_id}
                                onChange={(id) => setData('bank_account_id', id)}
                                banks={banks}
                                error={errors.bank_account_id}
                                keepId={data.original_bank_account_id}
                            />
                        </div>
                    </>
                )}
            </>
        ),
    };

    return (
        <MasterIndex
            {...props}
            form={form}
            title="Pengeluaran"
            description="Biaya operasional outlet: sewa, listrik, gaji, perlengkapan, dll."
            icon="wallet"
            resource="expenses"
            singular="Pengeluaran"
            addLabel="Catat Pengeluaran"
            defaultSort="spent_on"
            defaultDirection="desc"
            headerActions={
                <Link
                    href={route('expense-categories.index')}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                >
                    <Icon name="tag" className="h-4 w-4" /> Kategori
                </Link>
            }
            searchPlaceholder="Cari keterangan atau kategori..."
            filterControls={[
                { type: 'daterange', from: 'from', to: 'to', label: 'Tanggal', presets: datePresets(today), max: today },
                { name: 'category', label: 'Kategori', options: categories.map((c) => ({ value: c.id, label: c.name })) },
                { name: 'bank', label: 'Akun', options: banks.map((b) => ({ value: b.id, label: b.label })) },
            ]}
            emptyText={{ title: 'Belum ada pengeluaran', body: 'Catat biaya operasional agar laporan laba rugi akurat.' }}
            columns={[
                {
                    key: 'spent_on',
                    label: 'Tanggal',
                    sortable: true,
                    className: 'whitespace-nowrap',
                    render: (e) => <span className="text-sm text-slate-700">{fullDate(e.spent_on)}</span>,
                },
                {
                    key: 'description',
                    label: 'Keterangan',
                    render: (e, ctx) => (
                        <div className="min-w-0">
                            <p className={cx('truncate font-medium', ctx.trashed ? 'text-slate-500 line-through' : 'text-slate-900')}>
                                <Highlight text={e.description} query={ctx.search} />
                            </p>
                            <p className="text-xs text-slate-500">{e.category_name}</p>
                        </div>
                    ),
                },
                {
                    key: 'paid_from',
                    label: 'Dibayar dari',
                    hideOnMobile: true,
                    render: (e) => (
                        <span
                            className={cx(
                                'rounded-full px-2 py-0.5 text-xs font-medium',
                                e.paid_from === 'bank'
                                    ? 'bg-sky-50 text-sky-700'
                                    : e.paid_from === 'cash_drawer'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-100 text-slate-500',
                            )}
                        >
                            {e.paid_from_label}
                        </span>
                    ),
                },
                {
                    key: 'amount',
                    label: 'Nominal',
                    sortable: true,
                    align: 'right',
                    className: 'whitespace-nowrap font-semibold tabular-nums text-slate-900',
                    render: (e) => formatRupiah(e.amount),
                },
                { key: 'user', label: 'Dicatat', hideOnMobile: true, render: (e) => <span className="text-sm text-slate-500">{e.user ?? '-'}</span> },
            ]}
        />
    );
}
