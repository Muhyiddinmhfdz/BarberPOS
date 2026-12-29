<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Concerns\ListsRecords;
use App\Http\Controllers\Controller;
use App\Http\Requests\Inventory\PurchasePaymentRequest;
use App\Http\Requests\Inventory\StorePurchaseRequest;
use App\Http\Requests\Transactions\VoidTransactionRequest;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\PurchasePayment;
use App\Models\Supplier;
use App\Services\PurchaseService;
use App\Support\FundSource;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/** Pembelian produk dari supplier: daftar, catat (stok masuk + HPP), detail, batalkan, dan pembayaran ke supplier (terpisah, bisa dicicil). */
class PurchaseController extends Controller
{
    use ListsRecords;

    public function index(Request $request): Response
    {
        [$sort, $direction] = $this->sorting($request, ['purchased_on', 'total', 'number'], 'purchased_on');
        $filters = [
            'search' => $this->searchTerm($request),
            'status' => $this->choice($request, 'status', ['open', 'paid', 'void']),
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
            ->when($filters['status'] === 'open', fn (Builder $q) => $q->whereNull('voided_at')->whereColumn('paid_amount', '<', 'total'))
            ->when($filters['status'] === 'paid', fn (Builder $q) => $q->whereNull('voided_at')->whereColumn('paid_amount', '>=', 'total'))
            ->when($filters['status'] === 'void', fn (Builder $q) => $q->whereNotNull('voided_at'))
            ->with(['items:id,purchase_id,product_name,quantity', 'user:id,name'])
            ->orderBy($sort, $direction)->orderBy('id', $direction);

        $done = (clone $base)->whereNull('voided_at');
        $period = $this->periodLabel($filters['from'], $filters['to']);
        // Hutang selalu dihitung dari semua pembelian yang belum lunas (tidak ikut filter tanggal).
        $open = Purchase::query()->whereNull('voided_at')->whereColumn('paid_amount', '<', 'total');
        $today = now(config('pos.timezone'))->toDateString();

        return Inertia::render('Purchases/Index', [
            'items' => $this->paginate($items, $filters['per_page'], fn (Purchase $p) => $this->row($p)),
            'filters' => $filters,
            'perPageOptions' => $this->perPageOptions,
            'voidedCount' => (clone $base)->whereNotNull('voided_at')->count(),
            'openCount' => (clone $base)->whereNull('voided_at')->whereColumn('paid_amount', '<', 'total')->count(),
            'stats' => [
                ['label' => 'Pembelian', 'value' => (clone $done)->count(), 'tone' => 'slate', 'hint' => $period],
                ['label' => 'Total belanja', 'value' => $this->rupiah((int) (clone $done)->sum('total')), 'tone' => 'amber', 'hint' => $period],
                ['label' => 'Sudah dibayar', 'value' => $this->rupiah((int) (clone $done)->sum('paid_amount')), 'tone' => 'emerald', 'hint' => 'Dari pembelian di '.mb_strtolower($period)],
                [
                    'label' => 'Hutang supplier',
                    'value' => $this->rupiah((int) (clone $open)->sum('total') - (int) (clone $open)->sum('paid_amount')),
                    'tone' => 'sky',
                    'hint' => (clone $open)->count().' belum lunas'.(($late = (clone $open)->whereNotNull('due_on')->where('due_on', '<', $today)->count()) ? " · {$late} lewat jatuh tempo" : ''),
                ],
            ],
            'options' => [
                'suppliers' => Supplier::withTrashed()->orderBy('name')->get(['id', 'name', 'is_active', 'deleted_at'])
                    ->map(fn (Supplier $s) => ['value' => (string) $s->id, 'label' => $s->name, 'selectable' => $s->is_active && ! $s->trashed()]),
                'products' => Product::orderBy('name')->get(['id', 'name', 'stock', 'cost', 'price', 'is_active'])
                    ->map(fn (Product $p) => $p->only(['id', 'name', 'stock', 'cost', 'price', 'is_active'])),
                'banks' => FundSource::banks(),
            ],
            'today' => $today,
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

    public function pay(PurchasePaymentRequest $request, Purchase $purchase, PurchaseService $purchases): JsonResponse
    {
        try {
            $payment = $purchases->pay($purchase, $request->validated(), $request->user());
            $purchase->refresh();

            return response()->json([
                'message' => 'Pembayaran '.$this->rupiah($payment->amount).' dicatat. '
                    .($purchase->remaining() > 0 ? 'Sisa tagihan '.$this->rupiah($purchase->remaining()).'.' : "Pembelian {$purchase->number} lunas."),
                'data' => $this->detail($purchase),
            ], 201);
        } catch (HttpExceptionInterface|ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Pembayaran gagal disimpan. Silakan coba lagi.'], 500);
        }
    }

    public function voidPayment(VoidTransactionRequest $request, Purchase $purchase, PurchasePayment $payment, PurchaseService $purchases): JsonResponse
    {
        abort_unless($payment->purchase_id === $purchase->id, 404);

        try {
            $purchases->voidPayment($payment, $request->validated('reason'), $request->user());

            return response()->json([
                'message' => 'Pembayaran '.$this->rupiah($payment->amount).' dibatalkan. Sisa tagihan bertambah lagi.',
                'data' => $this->detail($purchase->refresh()),
            ]);
        } catch (HttpExceptionInterface|ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Pembayaran gagal dibatalkan. Silakan coba lagi.'], 500);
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
            'paid_amount' => $p->paid_amount,
            'remaining' => $p->remaining(),
            'payment_status' => $p->paymentStatus(),
            'payment_label' => Purchase::paymentStatusLabel($p->paymentStatus()),
            'due_on' => $p->due_on?->toDateString(),
            'overdue' => ! $p->isVoided() && $p->remaining() > 0 && $p->due_on && $p->due_on->toDateString() < now(config('pos.timezone'))->toDateString(),
            'user' => $p->user?->name,
            'voided' => $p->isVoided(),
        ];
    }

    /** @return array<string, mixed> */
    private function detail(Purchase $p): array
    {
        $p->loadMissing(['items', 'user', 'voider', 'payments' => fn ($q) => $q->with(['user:id,name', 'voider:id,name'])->orderBy('paid_on')->orderBy('id')]);
        $local = fn ($t) => $t?->timezone(config('pos.timezone'))->locale('id')->translatedFormat('j F Y H.i');

        return [
            ...$this->row($p),
            'notes' => $p->notes,
            'created_at_local' => $local($p->created_at),
            'lines' => $p->items->map(fn (PurchaseItem $i) => [
                'product' => $i->product_name,
                'quantity' => $i->quantity,
                'unit_cost' => $i->unit_cost,
                'subtotal' => $i->subtotal,
            ])->values(),
            'payments' => $p->payments->map(fn (PurchasePayment $pay) => [
                'id' => $pay->id,
                'paid_on' => $pay->paid_on->toDateString(),
                'amount' => $pay->amount,
                'paid_from' => FundSource::label($pay->paid_from, $pay->bank_label),
                'source' => $pay->paid_from->value,
                'notes' => $pay->notes,
                'user' => $pay->user?->name,
                'voided' => $pay->isVoided(),
                'voided_by' => $pay->voider?->name,
                'void_reason' => $pay->void_reason,
            ])->values(),
            'voided_at_local' => $local($p->voided_at),
            'voided_by' => $p->voider?->name,
            'void_reason' => $p->void_reason,
        ];
    }
}
