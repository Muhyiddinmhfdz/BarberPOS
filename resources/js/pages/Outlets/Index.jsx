import OutletChoiceList from '../../components/OutletChoiceList';
import { Card } from '../../components/ui';
import AppLayout from '../../layouts/AppLayout';

export default function Index({ choices }) {
    return (
        <AppLayout
            title="Outlet Saya"
            header={
                <>
                    <h1 className="text-xl font-semibold text-slate-900">Outlet Saya</h1>
                    <p className="mt-0.5 text-sm text-slate-500">Outlet yang bisa Anda akses beserta role Anda di masing-masing outlet.</p>
                </>
            }
        >
            <Card className="max-w-2xl">
                {choices.length === 0 ? <p className="text-sm text-slate-500">Belum ada outlet aktif yang bisa Anda akses.</p> : <OutletChoiceList choices={choices} />}
            </Card>
        </AppLayout>
    );
}
