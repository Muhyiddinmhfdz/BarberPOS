import { ActiveSwitch, StatusToggle, TitleCell, statusFilter, updatedColumn } from '../../components/datatable/cells';
import MasterIndex from '../../components/datatable/MasterIndex';
import Icon from '../../components/Icon';
import MoneyInput from '../../components/crud/MoneyInput';
import { Field, Input, cx } from '../../components/ui';

const SCOPE_HINT = {
    item: 'Dipilih per layanan / produk di modal Bayar.',
    transaction: 'Memotong total belanja (setelah diskon item).',
};

function ScopeBadge({ scope, label }) {
    return (
        <span
            className={cx(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
                scope === 'item' ? 'bg-sky-50 text-sky-700 ring-sky-200' : 'bg-violet-50 text-violet-700 ring-violet-200',
            )}
        >
            {label}
        </span>
    );
}

function Choice({ options, value, onChange }) {
    return (
        <div className="mt-1 grid grid-cols-2 gap-2">
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    onClick={() => onChange(o.value)}
                    className={cx(
                        'rounded-lg border px-3 py-2.5 text-sm font-semibold transition',
                        value === o.value ? 'border-amber-400 bg-amber-50 text-slate-900 ring-2 ring-amber-200' : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                    )}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

function makeForm(types, scopes) {
    return {
        defaults: (d) => ({
            name: d?.name ?? '',
            type: d?.type ?? 'percent',
            value: d?.value ?? '',
            scope: d?.scope ?? 'item',
            is_active: d?.is_active ?? true,
        }),
        fields: ({ data, setData, errors, firstInput }) => (
            <>
                <Field label="Nama diskon" error={errors.name} className="sm:col-span-2">
                    <Input
                        ref={firstInput}
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        maxLength={100}
                        placeholder="Mis. Member 10%, Promo Pelajar"
                        required
                    />
                </Field>
                <Field label="Berlaku untuk" error={errors.scope} hint={SCOPE_HINT[data.scope]}>
                    <Choice options={scopes} value={data.scope} onChange={(v) => setData('scope', v)} />
                </Field>
                <Field label="Jenis" error={errors.type}>
                    <Choice
                        options={types}
                        value={data.type}
                        onChange={(v) => {
                            setData('type', v);
                            setData('value', '');
                        }}
                    />
                </Field>
                <Field label={data.type === 'percent' ? 'Persen' : 'Nominal'} error={errors.value} className="sm:col-span-2">
                    {data.type === 'percent' ? (
                        <div className="relative mt-1 w-40">
                            <Input
                                type="text"
                                inputMode="decimal"
                                value={data.value}
                                onChange={(e) => setData('value', e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))}
                                placeholder="10"
                                className="!mt-0 pr-8 text-right tabular-nums"
                            />
                            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-sm text-slate-500">%</span>
                        </div>
                    ) : (
                        <MoneyInput value={data.value} onChange={(v) => setData('value', v)} placeholder="5.000" className="sm:w-60" />
                    )}
                </Field>
                <ActiveSwitch data={data} setData={setData} errors={errors} label="Aktif (bisa dipilih di modal Bayar)" />
            </>
        ),
    };
}

export default function Index(props) {
    const { types, scopes } = props;
    return (
        <MasterIndex
            {...props}
            form={makeForm(types, scopes)}
            title="Diskon"
            description="Diskon yang bisa dipilih kasir di modal Bayar, per item atau per transaksi."
            icon="percent"
            resource="discounts"
            singular="Diskon"
            canToggle
            searchPlaceholder="Cari nama diskon..."
            filterControls={[{ name: 'scope', label: 'Berlaku', options: scopes }, statusFilter]}
            columns={[
                { key: 'name', label: 'Diskon', sortable: true, render: (d, ctx) => <TitleCell item={d} ctx={ctx} /> },
                {
                    key: 'value',
                    label: 'Nilai',
                    sortable: true,
                    render: (d) => (
                        <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-slate-900">
                            <Icon name="percent" className="h-3.5 w-3.5 text-amber-500" /> {d.value_label}
                        </span>
                    ),
                },
                { key: 'scope', label: 'Berlaku', sortable: true, render: (d) => <ScopeBadge scope={d.scope} label={d.scope_label} /> },
                { key: 'is_active', label: 'Status', render: (d, ctx) => <StatusToggle item={d} ctx={ctx} /> },
                updatedColumn,
            ]}
        />
    );
}
