import { Head, Link } from '@inertiajs/react';
import Icon from '../components/Icon';
import { InstallButton } from '../components/PwaPrompts';

export default function GuestLayout({ title, children }) {
    return (
        <div className="flex min-h-full flex-col items-center bg-slate-100 px-4 py-10 sm:justify-center">
            <Head title={title} />

            <Link href="/" className="flex items-center gap-2.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-amber-400">
                    <Icon name="scissors" className="h-6 w-6" />
                </span>
                <span className="text-2xl font-bold tracking-tight text-slate-900">
                    Barber<span className="text-amber-500">POS</span>
                </span>
            </Link>

            <div className="mt-6 w-full overflow-hidden rounded-xl bg-white px-6 py-6 shadow-sm ring-1 ring-slate-200 sm:max-w-md">{children}</div>
            <InstallButton className="mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200" />
        </div>
    );
}
