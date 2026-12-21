<?php

namespace App\Http\Controllers\Inventory;

use App\Enums\MoneySource;
use App\Http\Controllers\Concerns\ListsRecords;
use App\Http\Controllers\Controller;
use App\Http\Requests\Inventory\StorePurchaseRequest;
use App\Http\Requests\Transactions\VoidTransactionRequest;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\Supplier;
use App\Services\PurchaseService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/** Pembelian produk dari supplier: daftar, catat (stok masuk + HPP), detail, batalkan. */
class PurchaseController extends Controller
{
    use ListsRecords;

    public function index(Request $request): Response
    {
        [$sort, $direction] = $this->sorting($request, ['purchased_on', 'total', 'number'], 'purchased_on');
        $filters = [
            'search' => $this->searchTerm($request),
            'status' => $this->choice($request, 'status', ['done', 'void']),
            'supplier' => $this->idParam($request, 'supplier'),
            'from' => $this->dateParam($request, 'from'),
            'to' => $this->dateParam($request, 'to'),
            'sort' => $sort,
            'direction' => $direction,
            'per_page' => $this->perPage($request),
            'trashed' => false,
        ];

        $base = Purchase::query()
            ->when($filters['search'] !== '', function (Builder $q) use ($filters) {
                $term = '%'.addcslashes($filters['search'], '%_\\').'%';
                $q->where(fn (Builder $q) => $q->where('number', 'like', $term)->orWhere('supplier_name', 'like', $term)
                    ->orWhereHas('items', fn (Builder $i) => $i->where('product_name', 'like', $term)));
            })
            ->when($filters['supplier'], fn (Builder $q, int $id) => $q->where('supplier_id', $id))
            ->when($filters['from'], fn (Builder $q, string $d) => $q->where('purchased_on', '>=', $d))
            ->when($filters['to'], fn (Builder $q, string $d) => $q->where('purchased_on', '<=', $d));

        $items = (clone $base)
            ->when($filters['status'] === 'done', fn (Builder $q) => $q->whereNull('voided_at'))
            ->when($filters['status'] === 'void', fn (Builder $q) => $q->whereNotNull('voided_at'))
            ->with(['items:id,purchase_id,product_name,quantity', 'user:id,name'])
            ->orderBy($sort, $direction)->orderBy('id', $direction);

        $done = (clone $base)->whereNull('voided_at');
        $period = $this->periodLabel($filters['from'], $filters['to']);

        return Inertia::render('Purchases/Index', [
            'items' => $this->paginate($items, $filters['per_page'], fn (Purchase $p) => $this->row($p)),
            'filters' => $filters,
            'perPageOptions' => $this->perPageOptions,
            'voidedCount' => (clone $base)->whereNotNull('voided_at')->count(),
            'stats' => [
                ['label' => 'Pembelian', 'value' => (clone $done)->count(), 'tone' => 'slate', 'hint' => $period],
                ['label' => 'Total belanja', 'value' => $this->rupiah((int) (clone $done)->sum('total')), 'tone' => 'amber', 'hint' => $period],
                ['label' => 'Dari kas laci', 'value' => $this->rupiah((int) (clone $done)->where('paid_from', MoneySource::CashDrawer)->sum('total')), 'tone' => 'emerald', 'hint' => 'Mengurangi uang laci'],
                ['label' => 'Di luar kas', 'value' => $this->rupiah((int) (clone $done)->where('paid_from', MoneySource::Other)->sum('total')), 'tone' => 'sky', 'hint' => 'Transfer / uang owner'],
            ],
            'options' => [
                'suppliers' => Supplier::withTrashed()->orderBy('name')->get(['id', 'name', 'is_active', 'deleted_at'])
                    ->map(fn (Supplier $s) => ['value' => (string) $s->id, 'label' => $s->name, 'selectable' => $s->is_active && ! $s->trashed()]),
                'products' => Product::orderBy('name')->get(['id', 'name', 'stock', 'cost', 'price', 'is_active'])
                    ->map(fn (Product $p) => $p->only(['id', 'name', 'stock', 'cost', 'price', 'is_active'])),
                'sources' => MoneySource::options(),
            ],
            'today' => now(config('pos.timezone'))->toDateString(),
        ]);
    }

    public function store(StorePurchaseRequest $request, PurchaseService $purchases): JsonResponse
    {
        try {
            $purchase = $purchases->create($request->validated(), $request->user());

            return response()->json([
                'message' => "Pembelian {$purchase->number} dicatat. Stok produk sudah bertambah.",
                'data' => $this->detail($purchase),
            ], 201);
        } catch (HttpExceptionInterface|ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Pembelian gagal disimpan. Silakan coba lagi.'], 500);
        }
    }

    public function show(Purchase $purchase): JsonResponse
    {
        return response()->json(['data' => $this->detail($purchase)]);
    }

    public function void(VoidTransactionRequest $request, Purchase $purchase, PurchaseService $purchases): JsonResponse
    {
        try {
            $purchase = $purchases->void($purchase, $request->validated('reason'), $request->user());

            return response()->json([
                'message' => "Pembelian {$purchase->number} dibatalkan. Stok produk sudah dikurangi lagi.",
                'data' => $this->detail($purchase),
            ]);
        } catch (HttpExceptionInterface|ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Pembelian gagal dibatalkan. Silakan coba lagi.'], 500);
        }
    }

    /** @return array<string, mixed> */
    private function row(Purchase $p): array
    {
        return [
            'id' => $p->id,
            'number' => $p->number,
            'purchased_on' => $p->purchased_on->toDateString(),
            'supplier' => $p->supplier_name,
            'items' => $p->items->map(fn (PurchaseItem $i) => "{$i->product_name} ×{$i->quantity}")->implode(', '),
            'total' => $p->total,
            'paid_from' => $p->paid_from->short(),
            'user' => $p->user?->name,
            'voided' => $p->isVoided(),
        ];
    }

    /** @return array<string, mixed> */
    private function detail(Purchase $p): array
    {
        $p->loadMissing(['items', 'user', 'voider']);
        $local = fn ($t) => $t?->timezone(config('pos.timezone'))->format('d/m/Y H:i');

        return [
            ...$this->row($p),
            'paid_from_label' => $p->paid_from->label(),
            'notes' => $p->notes,
            'created_at_local' => $local($p->created_at),
            'lines' => $p->items->map(fn (PurchaseItem $i) => [
                'product' => $i->product_name,
                'quantity' => $i->quantity,
                'unit_cost' => $i->unit_cost,
                'subtotal' => $i->subtotal,
            ])->values(),
            'voided_at_local' => $local($p->voided_at),
            'voided_by' => $p->voider?->name,
            'void_reason' => $p->void_reason,
        ];
    }
}
