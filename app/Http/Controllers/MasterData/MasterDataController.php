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

    /** Jumlah baris per halaman yang boleh dipilih. */
    protected const PER_PAGE = [10, 20, 50, 100];

    /**
     * Kolom yang boleh di-sort dari tabel (whitelist, jangan pernah sort kolom bebas dari URL).
     *
     * @return list<string>
     */
    protected function sortable(): array
    {
        return ['name', 'created_at', 'updated_at'];
    }

    /** Model punya kolom is_active (filter status + tombol aktif/nonaktif). */
    protected function hasStatus(): bool
    {
        return true;
    }

    /**
     * Filter tambahan per modul selain status, mis. member pada pelanggan.
     *
     * @param  array<string, mixed>  $filters
     */
    protected function applyExtraFilters(Builder $query, array $filters): void {}

    /** @return array<string, mixed> nilai filter tambahan dari URL */
    protected function extraFilters(Request $request): array
    {
        return [];
    }

    /**
     * Kartu ringkasan di atas tabel.
     *
     * @return list<array{label: string, value: int|string, tone: string, hint?: string}>
     */
    protected function stats(): array
    {
        $total = $this->model()::count();
        $active = $this->hasStatus() ? $this->model()::where('is_active', true)->count() : $total;

        return [
            ['label' => "Total {$this->label()}", 'value' => $total, 'tone' => 'slate'],
            ['label' => 'Aktif', 'value' => $active, 'tone' => 'emerald', 'hint' => 'Tampil di POS'],
            ['label' => 'Nonaktif', 'value' => $total - $active, 'tone' => 'amber', 'hint' => 'Disembunyikan dari POS'],
        ];
    }

    /**
     * DataTable server-side: cari, filter, sort, dan paging semuanya dikerjakan
     * di database; React hanya menerima satu halaman data.
     */
    public function index(Request $request): Response
    {
        $trashed = $request->boolean('trashed');
        $sortable = $trashed ? [...$this->sortable(), 'deleted_at'] : $this->sortable();
        $explicitSort = in_array($request->query('sort'), $sortable, true);

        // Default: urut nama A-Z; di tab Terhapus: yang terakhir dihapus di atas.
        $sort = $explicitSort ? $request->query('sort') : ($trashed ? 'deleted_at' : 'name');
        $direction = $explicitSort
            ? ($request->query('direction') === 'desc' ? 'desc' : 'asc')
            : ($trashed ? 'desc' : 'asc');
        $perPage = in_array((int) $request->query('per_page'), static::PER_PAGE, true) ? (int) $request->query('per_page') : 20;
        $status = $this->hasStatus() && in_array($request->query('status'), ['active', 'inactive'], true)
            ? $request->query('status') : null;

        $filters = [
            'search' => mb_substr(trim((string) $request->query('search', '')), 0, 100),
            'trashed' => $trashed,
            'status' => $status,
            'sort' => $sort,
            'direction' => $direction,
            'per_page' => $perPage,
            ...$this->extraFilters($request),
        ];

        $query = $this->model()::query()
            ->when($filters['trashed'], fn (Builder $q) => $q->onlyTrashed())
            ->when($status, fn (Builder $q) => $q->where('is_active', $status === 'active'))
            ->when($filters['search'] !== '', function (Builder $q) use ($filters) {
                $term = '%'.addcslashes($filters['search'], '%_\\').'%';
                $q->where(function (Builder $q) use ($term) {
                    foreach ($this->searchColumns() as $column) {
                        $q->orWhere($column, 'like', $term);
                    }
                });
            });

        $this->applyExtraFilters($query, $filters);

        $items = $query
            ->orderBy($sort, $direction)
            ->orderBy('id')
            ->paginate($perPage)
            ->onEachSide(1)
            ->withQueryString()
            ->through(fn (Model $item) => [
                ...$this->present($item),
                'updated_at' => $item->updated_at?->toIso8601String(),
                'deleted_at' => $item->deleted_at?->toIso8601String(),
            ]);

        return Inertia::render("{$this->page()}/Index", [
            'items' => $items,
            'filters' => $filters,
            'perPageOptions' => static::PER_PAGE,
            'stats' => $this->stats(),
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

    /** Aktif/nonaktif langsung dari tabel. */
    protected function toggleItem(Model $item): RedirectResponse
    {
        abort_unless($this->hasStatus(), 404);

        $item->update(['is_active' => ! $item->is_active]);

        return back()->with('status', "{$this->label()} {$item->name} ".($item->is_active ? 'diaktifkan.' : 'dinonaktifkan.'));
    }

    protected function restoreItem(Model $item): RedirectResponse
    {
        $item->restore();

        return back()->with('status', "{$this->label()} {$item->name} berhasil dipulihkan.");
    }
}
