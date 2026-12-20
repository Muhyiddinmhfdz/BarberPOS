import { Link } from '@inertiajs/react';
import OutletChoiceList from '../../components/OutletChoiceList';
import GuestLayout from '../../layouts/GuestLayout';

export default function Select({ choices }) {
    return (
        <GuestLayout title="Pilih Outlet">
            <h1 className="text-lg font-semibold text-slate-900">Pilih outlet</h1>
            <p className="mb-5 mt-1 text-sm text-slate-500">Pilih outlet yang ingin Anda kelola. Anda bisa berpindah outlet kapan saja tanpa logout.</p>

            {choices.length === 0 ? (
                <>
                    <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
                        Belum ada outlet aktif yang bisa Anda akses. Hubungi owner outlet Anda, atau buat outlet baru.
                    </div>
                    <Link href={route('outlets.create-first')} className="mt-4 flex w-full justify-center rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800">
                        Buat outlet baru
                    </Link>
                </>
            ) : (
                <OutletChoiceList choices={choices} />
            )}

            <p className="mt-5 text-center">
                <Link href={route('logout')} method="post" as="button" className="text-sm text-slate-500 underline hover:text-slate-700">
                    Logout
                </Link>
            </p>
        </GuestLayout>
    );
}
