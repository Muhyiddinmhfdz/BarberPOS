import { usePage } from '@inertiajs/react';
import Icon from '../../components/Icon';
import AppLayout from '../../layouts/AppLayout';

export default function Placeholder({ module }) {
    const { outlet, can } = usePage().props;

    return (
        <AppLayout
            title={module.label}
            header={
                <>
                    <h1 className="text-xl font-semibold text-slate-900">{module.label}</h1>
                    <p className="mt-0.5 text-sm text-slate-500">{module.description}</p>
                </>
            }
        >
            <div className="flex flex-col items-center rounded-xl border-2 border-dashed border-slate-200 bg-white px-6 py-16 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                    <Icon name={module.icon} className="h-7 w-7" />
                </span>
                <h2 className="mt-4 text-lg font-semibold text-slate-800">Modul {module.label} segera hadir</h2>
                <p className="mt-1 max-w-md text-sm text-slate-500">
                    Data modul ini nantinya hanya menampilkan milik outlet{' '}
                    <span className="font-medium text-slate-700">
                        {outlet.name} ({outlet.code})
                    </span>
                    .
                </p>

                {module.key === 'reports' && (
                    <div className="mt-6 grid w-full max-w-lg gap-3 text-left text-sm">
                        <div className="rounded-lg bg-slate-50 px-4 py-3">Laporan penjualan harian &amp; per kapster</div>
                        {can['reports.sensitive'] ? (
                            <div className="rounded-lg bg-amber-50 px-4 py-3 text-amber-900">Laporan laba/rugi &amp; konsolidasi outlet (khusus owner)</div>
                        ) : (
                            <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-4 py-3 text-slate-400">
                                <Icon name="lock" className="h-4 w-4" /> Laporan sensitif hanya untuk owner
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
