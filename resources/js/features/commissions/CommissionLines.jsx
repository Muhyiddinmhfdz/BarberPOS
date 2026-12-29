import { useState } from 'react';
import Icon from '../../components/Icon';
import { cx } from '../../components/ui';
import { fullDate } from '../../lib/date';
import { formatPercent, formatRupiah } from '../../lib/format';
import TransactionDetailModal from '../transactions/TransactionDetailModal';

/** Rupiah bertanda untuk potongan: "− Rp 16.000". */
export const signedRupiah = (value) => `${value < 0 ? '− ' : ''}${formatRupiah(Math.abs(value))}`;

/** Gabungkan baris komisi menjadi per nota, dipisah koreksi (void / terlambat masuk) dan periode ini. */
export function commissionGroups(lines) {
    return [
        { key: 'correction', title: 'Koreksi' },
        { key: 'period', title: 'Periode ini' },
    ]
        .map((group) => {
            const notes = new Map();
            lines
                .filter((l) => l.kind === group.key)
                .forEach((l) => {
                    const note = notes.get(l.transaction_id) ?? { id: l.transaction_id, number: l.number, date: l.date, amount: 0, lines: [] };
                    note.amount += l.amount;
                    note.lines.push(l);
                    notes.set(l.transaction_id, note);
                });
            const list = [...notes.values()];
            return { ...group, notes: list, amount: list.reduce((sum, n) => sum + n.amount, 0) };
        })
        .filter((group) => group.notes.length);
}

/** Rincian komisi per nota; tombol "Lihat nota" membuka struknya. onChanged: nota di-void dari sini. */
export default function CommissionLines({ lines, onChanged }) {
    const [transaction, setTransaction] = useState(null);

    return (
        <div className="space-y-5">
            {commissionGroups(lines).map((g) => (
                <section key={g.key}>
                    <div className="flex items-baseline justify-between gap-3 text-sm font-semibold text-slate-900">
                        <h3>
                            {g.title} <span className="font-normal text-slate-500">({g.notes.length} nota)</span>
                        </h3>
                        <span className="tabular-nums">{signedRupiah(g.amount)}</span>
                    </div>
                    <ul className="mt-2 space-y-2">
                        {g.notes.map((note) => (
                            <li key={note.id} className="rounded-lg px-3 py-2.5 text-sm ring-1 ring-slate-200">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="break-all font-mono font-semibold text-slate-900">{note.number}</p>
                                        <p className="text-xs text-slate-500">{fullDate(note.date)}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setTransaction(note.id)}
                                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900"
                                    >
                                        <Icon name="receipt" className="h-3.5 w-3.5" /> Lihat nota
                                    </button>
                                </div>
                                <ul className="mt-2 space-y-1.5 border-t border-slate-100 pt-2">
                                    {note.lines.map((l) => (
                                        <li key={l.item_id} className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="text-slate-700">{l.name}</p>
                                                <p className="text-xs text-slate-500">
                                                    {formatRupiah(l.net_total)} · komisi {formatPercent(l.percent)}
                                                </p>
                                                {l.reason && <p className={cx('text-xs font-medium', l.amount < 0 ? 'text-red-600' : 'text-sky-700')}>{l.reason}</p>}
                                            </div>
                                            <span className={cx('shrink-0 font-medium tabular-nums', l.amount < 0 ? 'text-red-600' : 'text-slate-900')}>{signedRupiah(l.amount)}</span>
                                        </li>
                                    ))}
                                </ul>
                                {note.lines.length > 1 && (
                                    <p className="mt-2 flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900">
                                        <span>Komisi nota ini</span>
                                        <span className="tabular-nums">{signedRupiah(note.amount)}</span>
                                    </p>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
            <TransactionDetailModal id={transaction} onClose={() => setTransaction(null)} onVoided={onChanged} />
        </div>
    );
}
