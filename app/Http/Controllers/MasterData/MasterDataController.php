<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Controllers\Controller;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Pola bersama data master (Layanan, Produk, Barber, Pelanggan):
 * daftar + pencarian + tab "Terhapus", soft delete, dan pulihkan.
 *
 * Semua query otomatis terbatas ke outlet aktif (trait BelongsToOutlet).
 */
abstract class MasterDataController extends Controller
{
    /** @return class-string<Model> */
    abstract protected function model(): string;

    /** Folder halaman React, mis. "Services". */
    abstract protected function page(): string;

    /** Prefix nama route, mis. "services". */
    abstract protected function routeName(): string;

    /** Label untuk pesan sukses, mis. "Layanan". */
    abstract protected function label(): string;

    /** @return list<string> kolom yang dicari */
    abstract protected function searchColumns(): array;

    /** @return array<string, mixed> data yang dikirim ke React per baris */
    abstract protected function present(Model $item): array;

    public function index(Request $request): Response
    {
        $filters = [
            'search' => trim((string) $request->query('search', '')),
            'trashed' => $request->boolean('trashed'),
        ];

        $items = $this->model()::query()
            ->when($filters['trashed'], fn (Builder $q) => $q->onlyTrashed())
            ->when($filters['search'] !== '', function (Builder $q) use ($filters) {
                $q->where(function (Builder $q) use ($filters) {
                    foreach ($this->searchColumns() as $column) {
                        $q->orWhere($column, 'like', '%'.$filters['search'].'%');
                    }
                });
            })
            ->orderBy('name')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Model $item) => [
                ...$this->present($item),
                'deleted_at' => $item->deleted_at?->translatedFormat('d M Y H:i'),
            ]);

        return Inertia::render("{$this->page()}/Index", [
            'items' => $items,
            'filters' => $filters,
            'trashedCount' => $this->model()::onlyTrashed()->count(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render("{$this->page()}/Form", ['item' => null]);
    }

    protected function editItem(Model $item): Response
    {
        return Inertia::render("{$this->page()}/Form", ['item' => $this->present($item)]);
    }

    /** @param  array<string, mixed>  $data */
    protected function storeItem(array $data): RedirectResponse
    {
        $item = $this->model()::create($data); // outlet_id diisi otomatis dari outlet aktif

        return redirect()->route("{$this->routeName()}.index")
            ->with('status', "{$this->label()} {$item->name} berhasil ditambahkan.");
    }

    /** @param  array<string, mixed>  $data */
    protected function updateItem(Model $item, array $data): RedirectResponse
    {
        $item->update($data);

        return redirect()->route("{$this->routeName()}.index")
            ->with('status', "{$this->label()} {$item->name} berhasil diperbarui.");
    }

    /** Soft delete: data dipindah ke tab "Terhapus", bisa dipulihkan. */
    protected function destroyItem(Model $item): RedirectResponse
    {
        $item->delete();

        return back()->with('status', "{$this->label()} {$item->name} dihapus. Data masih bisa dipulihkan dari tab Terhapus.");
    }

    protected function restoreItem(Model $item): RedirectResponse
    {
        $item->restore();

        return back()->with('status', "{$this->label()} {$item->name} berhasil dipulihkan.");
    }
}
