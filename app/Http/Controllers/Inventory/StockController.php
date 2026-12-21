<?php

namespace App\Http\Controllers\Inventory;

use App\Enums\StockMovementType;
use App\Http\Controllers\Concerns\ListsRecords;
use App\Http\Controllers\Controller;
use App\Http\Requests\Inventory\AdjustStockRequest;
use App\Models\Product;
use App\Models\StockMovement;
use App\Services\StockService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/** Stok produk: daftar + status, penyesuaian/opname, dan kartu stok (riwayat pergerakan). */
class StockController extends Controller
{
    use ListsRecords;

    public function index(Request $request): Response
    {
        [$sort, $direction] = $this->sorting($request, ['name', 'stock', 'cost'], 'name', 'asc');
        $filters = [
            'search' => $this->searchTerm($request),
            'status' => $this->choice($request, 'status', ['low', 'out']),
            'sort' => $sort,
            'direction' => $direction,
            'per_page' => $this->perPage($request),
            'trashed' => false,
        ];

        $low = fn (Builder $q) => $q->where('stock', '>', 0)->whereColumn('stock', '<=', 'min_stock');
        $query = Product::query()
            ->when($filters['search'] !== '', fn (Builder $q) => $q->where('name', 'like', '%'.addcslashes($filters['search'], '%_\\').'%'))
            ->when($filters['status'] === 'low', $low)
            ->when($filters['status'] === 'out', fn (Builder $q) => $q->where('stock', '<=', 0))
            ->orderBy($sort, $direction)->orderBy('id');

        $all = Product::query();

        return Inertia::render('Stocks/Index', [
            'items' => $this->paginate($query, $filters['per_page'], fn (Product $p) => $this->row($p)),
            'filters' => $filters,
            'perPageOptions' => $this->perPageOptions,
            'counts' => ['low' => (clone $all)->where($low)->count(), 'out' => (clone $all)->where('stock', '<=', 0)->count()],
            'stats' => [
                ['label' => 'Produk', 'value' => (clone $all)->count(), 'tone' => 'slate', 'hint' => (clone $all)->where('is_active', true)->count().' aktif di POS'],
                ['label' => 'Total unit', 'value' => number_format((int) (clone $all)->where('stock', '>', 0)->sum('stock'), 0, ',', '.'), 'tone' => 'sky'],
                ['label' => 'Nilai stok', 'value' => $this->rupiah((int) (clone $all)->where('stock', '>', 0)->sum(DB::raw('stock * cost'))), 'tone' => 'emerald', 'hint' => 'Stok × harga modal'],
                ['label' => 'Perlu belanja', 'value' => (clone $all)->where(fn (Builder $q) => $q->where('stock', '<=', 0)->orWhereColumn('stock', '<=', 'min_stock'))->count(), 'tone' => 'amber', 'hint' => 'Habis atau menipis'],
            ],
        ]);
    }

    /** Kartu stok semua produk (atau satu produk lewat ?product=). */
    public function movements(Request $request): Response
    {
        [$sort, $direction] = $this->sorting($request, ['created_at'], 'created_at');
        $filters = [
            'search' => $this->searchTerm($request),
            'product' => $this->idParam($request, 'product'),
            'type' => StockMovementType::tryFrom((string) $request->query('type'))?->value,
            'from' => $this->dateParam($request, 'from'),
            'to' => $this->dateParam($request, 'to'),
            'sort' => $sort,
            'direction' => $direction,
            'per_page' => $this->perPage($request),
            'trashed' => false,
        ];

        $query = StockMovement::query()->with(['product:id,name', 'user:id,name'])
            ->when($filters['search'] !== '', function (Builder $q) use ($filters) {
                $term = '%'.addcslashes($filters['search'], '%_\\').'%';
                $q->where(fn (Builder $q) => $q->where('reference_number', 'like', $term)->orWhere('notes', 'like', $term)
                    ->orWhereHas('product', fn (Builder $p) => $p->withTrashed()->where('name', 'like', $term)));
            })
            ->when($filters['product'], fn (Builder $q, int $id) => $q->where('product_id', $id))
            ->when($filters['type'], fn (Builder $q, string $type) => $q->where('type', $type));
        $this->whereLocalDates($query, 'created_at', $filters['from'], $filters['to']);

        return Inertia::render('Stocks/Movements', [
            'items' => $this->paginate($query->orderBy($sort, $direction)->orderBy('id', $direction), $filters['per_page'], fn (StockMovement $m) => [
                'id' => $m->id,
                'created_at' => $m->created_at->toIso8601String(),
                'product' => $m->product?->name,
                'product_id' => $m->product_id,
                'type' => $m->type->value,
                'type_label' => $m->type->label(),
                'quantity' => $m->quantity,
                'stock_after' => $m->stock_after,
                'unit_cost' => $m->unit_cost,
                'reference_number' => $m->reference_number,
                'notes' => $m->notes,
                'user' => $m->user?->name,
            ]),
            'filters' => $filters,
            'perPageOptions' => $this->perPageOptions,
            'options' => [
                'products' => Product::withTrashed()->orderBy('name')->get(['id', 'name'])->map(fn (Product $p) => ['value' => (string) $p->id, 'label' => $p->name]),
                'types' => collect(StockMovementType::options())->map(fn ($o) => ['value' => $o['value'], 'label' => $o['label']]),
            ],
            'today' => now(config('pos.timezone'))->toDateString(),
        ]);
    }

    public function adjust(AdjustStockRequest $request, Product $product, StockService $stock): JsonResponse
    {
        $data = $request->validated();

        try {
            $product = DB::transaction(function () use ($data, $product, $stock) {
                $locked = $stock->lock([$product->id])->first();
                $notes = $data['notes'] ?? null;

                match ($data['mode']) {
                    'in' => isset($data['unit_cost'])
                        ? $stock->receive($locked, $data['quantity'], $data['unit_cost'], StockMovementType::AdjustIn, notes: $notes)
                        : $stock->move($locked, $data['quantity'], StockMovementType::AdjustIn, notes: $notes),
                    'out' => $stock->move($locked, -$data['quantity'], StockMovementType::AdjustOut, notes: $notes),
                    'opname' => $data['quantity'] === $locked->stock
                        ? throw ValidationException::withMessages(['quantity' => "Stok sudah {$locked->stock}, tidak ada selisih."])
                        : $stock->move($locked, $data['quantity'] - $locked->stock, StockMovementType::Opname, notes: $notes),
                };

                return $locked;
            });

            return response()->json(['message' => "Stok {$product->name} sekarang {$product->stock}.", 'data' => $this->row($product)]);
        } catch (HttpExceptionInterface|ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Stok gagal disesuaikan. Silakan coba lagi.'], 500);
        }
    }

    /** @return array<string, mixed> */
    private function row(Product $p): array
    {
        return [
            'id' => $p->id,
            'name' => $p->name,
            'price' => $p->price,
            'stock' => $p->stock,
            'min_stock' => $p->min_stock,
            'cost' => $p->cost,
            'value' => max(0, $p->stock) * $p->cost,
            'status' => $p->stockStatus(),
            'is_active' => $p->is_active,
        ];
    }
}
