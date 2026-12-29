import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { Button, cx } from '../../components/ui';
import { formatDateTime, formatNumber, formatRupiah } from '../../lib/format';
import { http } from '../../lib/http';
import TransactionDetailModal, { StatusBadge } from '../transactions/TransactionDetailModal';

/** Detail pelanggan: ringkasan kunjungan + daftar transaksinya; klik transaksi untuk membuka struk. */
export default function CustomerHistoryModal({ customer, onClose }) {
    const [state, setState] = useState({ loading: true, summary: null, rows: [], next: null, error: null });
    const [transaction, setTransaction] = useState(null);
    const current = useRef(null);
    current.current = customer?.id;

    const load = async (page = 1) => {
        const requested = customer.id;
        setState((s) => ({ ...s, loading: true, error: null }));
        try {
            const { data } = await http.get(route('customers.history', { customer: requested, page }));
            if (current.current !== requested) return;
            setState((s) => {
                // Transaksi baru bisa menggeser halaman saat daftar terbuka: jangan tampil dua kali.
                const shown = new Set(page === 1 ? [] : s.rows.map((t) => t.id));
                const rows = [...(page === 1 ? [] : s.rows), ...data.transactions.filter((t) => !shown.has(t.id))];
                return { loading: false, summary: data.summary, rows, next: data.next_page, error: null };
            });
        } catch (err) {
            if (current.current === requested) setState((s) => ({ ...s, loading: false, error: err.message }));
        }
    };

    useEffect(() => {
        if (!customer) return; // sedang ditutup: biarkan isi terakhir selama animasi
        setState({ loading: true, summary: null, rows: [], next: null, error: null });
        load();
    }, [customer?.id]);

    const { summary, rows } = state;

    return (
        <>
            <Modal show={!!customer} onClose={onClose} maxWidth="max-w-xl">
                <div className="flex max-h-[92dvh] flex-col">
                    <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
                        <div className="min-w-0">
                            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                                <span className="truncate">{customer?.name}</span>
                                {customer?.is_member && <Icon name="star" className="h-4 w-4 shrink-0 text-amber-500" />}
                            </h2>
                            <p className="truncate text-sm text-slate-500">{[customer?.phone, customer?.email].filter(Boolean).join(' · ') || 'Tanpa kontak'}</p>
                            {customer?.notes && <p className="mt-1 text-sm text-slate-600">{customer.notes}</p>}
                        </div>
                        <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Tutup">
                            <Icon name="x" className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                        {summary && (
                            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                {[
                                    ['Kunjungan', formatNumber(summary.visits)],
                                    ['Total belanja', formatRupiah(summary.spent)],
                                    ['Terakhir datang', summary.last_visit ? formatDateTime(summary.last_visit) : 'Belum pernah'],
                                ].map(([label, value]) => (
                                    <div key={label} className="rounded-lg bg-slate-50 px-3 py-2.5 last:col-span-2 sm:last:col-span-1">
                                        <dt className="text-xs text-slate-500">{label}</dt>
                                        <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}

                        {rows.length > 0 && (
                            <ul className="divide-y divide-slate-100 text-sm">
                                {rows.map((t) => (
                                    <li key={t.id}>
                                        <button type="button" onClick={() => setTransaction(t.id)} className="-mx-2 flex w-[calc(100%+1rem)] items-start justify-between gap-3 rounded-lg px-2 py-3 text-left hover:bg-slate-50">
                                            <span className="min-w-0">
                                                <span className="block font-medium text-slate-900">{t.items.join(', ')}</span>
                                                <span className="mt-0.5 block text-xs text-slate-500">
                                                    {formatDateTime(t.paid_at)}
                                                    {t.barbers.length > 0 && ` · ${t.barbers.join(', ')}`}
                                                </span>
                                            </span>
                                            <span className="flex shrink-0 flex-col items-end gap-1">
                                                <span className={cx('font-semibold tabular-nums', t.voided ? 'text-slate-400 line-through' : 'text-slate-900')}>{formatRupiah(t.total)}</span>
                                                {t.voided && <StatusBadge voided />}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}

                        {summary && !rows.length && <p className="py-6 text-center text-sm text-slate-500">Belum ada transaksi. Pilih pelanggan ini di modal Bayar supaya kunjungannya tercatat.</p>}
                        {state.loading && !summary && <div className="h-40 animate-pulse rounded-lg bg-slate-100" />}
                        {state.error && (
                            <p className="text-center text-sm text-red-600">
                                {state.error}{' '}
                                <button type="button" onClick={() => load(summary ? state.next : 1)} className="font-semibold underline">
                                    Coba lagi
                                </button>
                            </p>
                        )}
                        {summary && state.next && !state.error && (
                            <div className="text-center">
                                <Button variant="secondary" onClick={() => load(state.next)} disabled={state.loading}>
                                    {state.loading ? 'Memuat…' : 'Tampilkan lebih banyak'}
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            </Modal>

            <TransactionDetailModal id={transaction} onClose={() => setTransaction(null)} onVoided={() => load()} />
        </>
    );
}
