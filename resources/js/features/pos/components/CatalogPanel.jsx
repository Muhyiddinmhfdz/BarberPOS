export default function CatalogPanel({ outlet }) {
    return (
        <section className="flex min-h-0 flex-1 flex-col rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
            <div className="flex items-center gap-2 border-b border-slate-100 p-4">
                <input
                    type="search"
                    placeholder="Cari layanan atau produk…"
                    disabled
                    className="w-full rounded-lg border-slate-200 bg-slate-50 text-sm"
                />
            </div>

            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <p className="text-lg font-semibold text-slate-700">Katalog layanan & produk</p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                    Akan menampilkan layanan, produk, dan barber milik <b>{outlet.name}</b> setelah modul tersebut dibuat.
                </p>
            </div>
        </section>
    );
}
