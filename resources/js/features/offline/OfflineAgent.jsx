import { Link, router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useMemo } from 'react';
import Icon from '../../components/Icon';
import { cx } from '../../components/ui';
import { prepareOffline } from './session';
import { useAutoSync } from './useAutoSync';

/**
 * Dipasang di semua halaman setelah login: menyiapkan POS untuk dipakai offline, mengirim transaksi
 * yang tertunda, dan mengingatkan kalau masih ada yang belum terkirim (mis. sebelum tutup kas).
 */
export default function OfflineAgent() {
    const { auth, outlet, can } = usePage().props;
    const enabled = Boolean(outlet && can.pos);
    const urls = useMemo(() => ({ transactions: route('pos.api.transactions.store'), bootstrap: route('pos.api.bootstrap'), cash: route('cash.open') }), []);
    const reloadPage = useCallback(() => router.reload(), []);
    const { online, syncing, pending, failed, unsent, elsewhere, openingUnsent } = useAutoSync({ outletId: outlet?.id, urls, enabled, onSent: reloadPage });

    useEffect(() => {
        if (enabled && online) prepareOffline({ userId: auth.user.id, outletId: outlet.id, bootstrapUrl: urls.bootstrap, customersUrl: route('pos.api.customers') });
    }, [enabled, online, auth.user.id, outlet?.id, urls]);

    if (!enabled || (!unsent && !openingUnsent && !elsewhere.length)) return null;

    const others = [...new Set(elsewhere.map((e) => e.outlet.name))].join(', ');
    return (
        <div
            role="status"
            className={cx('mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border px-4 py-3 text-sm print:hidden', failed ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900')}
        >
            <Icon name="sync" className={cx('h-4 w-4', syncing && 'animate-spin')} />
            <p className="min-w-0 flex-1">
                {openingUnsent && 'Kas yang dibuka offline di perangkat ini belum terkirim. '}
                {pending > 0 && `${pending} transaksi offline di perangkat ini belum terkirim, jadi belum masuk laporan dan kas. `}
                {failed > 0 && `${failed} transaksi offline ditolak server. `}
                {elsewhere.length > 0 && `${elsewhere.length} transaksi offline outlet ${others} belum terkirim; pindah ke outlet itu untuk mengirimnya.`}
            </p>
            {(unsent > 0 || openingUnsent) && (
                <Link href={route('modules.pos')} className="font-semibold underline">
                    Lihat di POS
                </Link>
            )}
        </div>
    );
}
