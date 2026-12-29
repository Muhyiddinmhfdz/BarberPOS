import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../../components/Icon';
import { cx } from '../../../components/ui';
import { formatRupiah } from '../../../lib/format';

const TABS = [
    { key: 'all', label: 'Semua' },
    { key: 'service', label: 'Layanan' },
    { key: 'product', label: 'Produk' },
];

/** Daftar layanan & produk aktif. Klik kartu = masuk keranjang. */
export default function CatalogPanel({ catalog, cartLines, onAdd, links, className }) {
    const [tab, setTab] = useState('all');
    const [query, setQuery] = useState('');
    const searchRef = useRef(null);

    // Tekan "/" untuk langsung mencari.
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
                e.preventDefault();
                searchRef.current?.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    const items = useMemo(() => {
        const all = [...catalog.services.map((s) => ({ ...s, kind: 'service' })), ...catalog.products.map((p) => ({ ...p, kind: 'product' }))];
        const q = query.trim().toLowerCase();
        return all.filter((i) => (tab === 'all' || i.kind === tab) && (!q || i.name.toLowerCase().includes(q) || i.description?.toLowerCase().includes(q)));
    }, [catalog, tab, query]);

    const inCart = useMemo(() => {
        const map = {};
        cartLines.forEach((l) => (map[`${l.type}-${l.id}`] = (map[`${l.type}-${l.id}`] ?? 0) + l.quantity));
        return map;
    }, [cartLines]);

    const counts = { all: catalog.services.length + catalog.products.length, service: catalog.services.length, product: catalog.products.length };

    const onSearchKey = (e) => {
        // Enter = tambahkan hasil pertama (cepat untuk kasir yang memakai keyboard).
        if (e.key === 'Enter' && items[0]) {
            onAdd(items[0], items[0].kind);
            setQuery('');
        }
        if (e.key === 'Escape') setQuery('');
    };

    return (
        <section className={cx('min-h-0 min-w-0 flex-1 flex-col bg-white shadow-sm ring-1 ring-slate-200 md:rounded-xl', className)}>
            <div className="space-y-3 border-b border-slate-100 p-3 sm:p-4">
                <div className="relative">
                    <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                        ref={searchRef}
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={onSearchKey}
                        placeholder="Cari layanan atau produk…"
                        title="Tekan / untuk langsung mencari"
                        className="w-full rounded-lg border-slate-200 bg-slate-50 pl-9 text-sm focus:border-amber-500 focus:bg-white focus:ring-amber-500"
                    />
                </div>
                <div className="flex gap-1">
                    {TABS.map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setTab(t.key)}
                            className={cx(
                                'rounded-full px-3.5 py-1.5 text-sm font-medium transition',
                                tab === t.key ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
                            )}
                        >
                            {t.label} <span className={cx('ml-1 text-xs', tab === t.key ? 'text-slate-300' : 'text-slate-400')}>{counts[t.key]}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
                {items.length === 0 ? (
                    <EmptyCatalog query={query} counts={counts} links={links} />
                ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {items.map((item) => {
                            const qty = inCart[`${item.kind}-${item.id}`];
                            return (
                                <button
                                    key={`${item.kind}-${item.id}`}
                                    type="button"
                                    onClick={() => onAdd(item, item.kind)}
                                    className={cx(
                                        'group relative flex min-h-[7.5rem] flex-col rounded-xl border p-3 text-left transition active:scale-[0.98]',
                                        qty ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 hover:border-amber-300 hover:bg-amber-50/40',
                                    )}
                                >
                                    <span
                                        className={cx(
                                            'mb-2 inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                                            item.kind === 'service' ? 'bg-sky-50 text-sky-700' : 'bg-violet-50 text-violet-700',
                                        )}
                                    >
                                        <Icon name={item.kind === 'service' ? 'scissors' : 'cube'} className="h-3 w-3" />
                                        {item.kind === 'service' ? 'Layanan' : 'Produk'}
                                    </span>
                                    <span className="line-clamp-2 font-semibold leading-snug text-slate-900">{item.name}</span>
                                    <span className="mt-auto flex items-end justify-between gap-2 pt-2">
                                        <span className="font-semibold tabular-nums text-slate-900">{formatRupiah(item.price)}</span>
                                        {item.duration_minutes && <span className="text-xs text-slate-400">{item.duration_minutes} mnt</span>}
                                        {item.kind === 'product' && (
                                            <span
                                                className={cx(
                                                    'rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                                                    item.stock_status === 'out'
                                                        ? 'bg-red-50 text-red-600'
                                                        : item.stock_status === 'low'
                                                          ? 'bg-amber-50 text-amber-700'
                                                          : 'text-slate-400',
                                                )}
                                            >
                                                {item.stock <= 0 ? 'Habis' : `Stok ${item.stock - (qty ?? 0)}`}
                                            </span>
                                        )}
                                    </span>
                                    {qty > 0 && (
                                        <span className="absolute right-2 top-2 flex h-6 min-w-[1.5rem] items-center justify-center rounded-full bg-amber-400 px-1.5 text-xs font-bold text-slate-900">
                                            {qty}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    );
}

function EmptyCatalog({ query, counts, links }) {
    if (query) {
        return (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center text-sm text-slate-500">
                <Icon name="search" className="mb-2 h-8 w-8 text-slate-300" />
                Tidak ada yang cocok dengan “{query}”.
            </div>
        );
    }

    return (
        <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <Icon name="inbox" className="mb-2 h-10 w-10 text-slate-300" />
            <p className="font-semibold text-slate-700">Belum ada layanan / produk aktif</p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">Tambahkan dulu di menu Layanan atau Produk, lalu muat ulang POS.</p>
            {counts.all === 0 && links && (
                <div className="mt-4 flex gap-2">
                    {links.services && (
                        <a href={links.services} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50">
                            Kelola Layanan
                        </a>
                    )}
                    {links.products && (
                        <a href={links.products} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50">
                            Kelola Produk
                        </a>
                    )}
                </div>
            )}
        </div>
    );
}
