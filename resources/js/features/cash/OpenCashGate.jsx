import { Link, router, usePage } from '@inertiajs/react';
import { toast } from '../../components/Toast';
import { http } from '../../lib/http';
import { isOpeningUnsent, useCashOpening } from '../offline/cashOpening';
import { useLogout } from '../offline/useLogout';
import OpenCashModal from './OpenCashModal';

const EXIT = 'text-sm font-medium text-slate-500 hover:text-slate-900';

/** Setelah login, kasir diminta mengisi modal awal dulu. required dihitung server (CashService::mustBeOpenedBy). */
export default function OpenCashGate({ required, outletId }) {
    const { outlets, can } = usePage().props;
    const logout = useLogout();
    // Kas sudah dibuka di perangkat ini saat offline dan sedang dikirim: jangan minta dua kali.
    const opening = useCashOpening();
    const sending = isOpeningUnsent(opening) && opening.outlet_id === outletId && !opening.error;

    const submit = async (data) => {
        try {
            const res = await http.post(route('cash.open'), data);
            toast.success(res.message);
        } catch (e) {
            // Sudah dibuka dari perangkat lain: ambil status terbaru, modal tertutup sendiri.
            if (e.status !== 409) throw e;
        }
        router.reload();
    };

    return (
        <OpenCashModal
            show={required && !sending}
            required
            onSubmit={submit}
            exit={
                <>
                    {outlets.length > 1 && (
                        <Link href={route('outlets.index')} className={EXIT}>
                            Ganti outlet
                        </Link>
                    )}
                    {can.attendance && (
                        <a href={route('attendance.kiosk')} className={EXIT}>
                            Absensi
                        </a>
                    )}
                    <button type="button" onClick={logout} className={EXIT}>
                        Logout
                    </button>
                </>
            }
        />
    );
}
