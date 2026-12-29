<?php

namespace App\Http\Controllers;

use App\Enums\OutletRole;
use App\Enums\StockMovementType;
use App\Http\Requests\Transactions\VoidTransactionRequest;
use App\Models\Barber;
use App\Models\PaymentMethod;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\User;
use App\Services\CurrentOutletService;
use App\Services\StockService;
use App\Support\Receipt;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * Riwayat transaksi outlet aktif: daftar (DataTable server-side), detail/struk, dan void.
 * Transaksi milik outlet lain otomatis 404 (global scope BelongsToOutlet).
 */
class TransactionHistoryController extends Controller
{
    private const PER_PAGE = [10, 20, 50, 100];

    private const SORTABLE = ['paid_at', 'total', 'number'];

    public function __construct(private CurrentOutletService $currentOutlet) {}

    public function index(Request $request): Response
    {
        $sort = in_array($request->query('sort'), self::SORTABLE, true) ? $request->query('sort') : 'paid_at';
        $direction = $request->has('sort') ? ($request->query('direction') === 'asc' ? 'asc' : 'desc') : 'desc';
        $date = fn (string $key) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $request->query($key)) ? $request->query($key) : null;
        $id = fn (string $key) => ctype_digit((string) $request->query($key)) ? (int) $request->query($key) : null;

        $filters = [
            'search' => mb_substr(trim((string) $request->query('search', '')), 0, 100),
            'status' => in_array($request->query('status'), ['paid', 'void'], true) ? $request->query('status') : null,
            'from' => $date('from'),
            'to' => $date('to'),
            'barber' => $id('barber'),
            'method' => $id('method'),
            'cashier' => $id('cashier'),
            'sort' => $sort,
            'direction' => $direction,
            'per_page' => in_array((int) $request->query('per_page'), self::PER_PAGE, true) ? (int) $request->query('per_page') : 20,
            'trashed' => false,
        ];

        // Filter selain status dipakai juga untuk kartu ringkasan.
        $base = Transaction::query()
            ->when($filters['search'] !== '', function (Builder $q) use ($filters) {
                $term = '%'.addcslashes($filters['search'], '%_\\').'%';
                $q->where(fn (Builder $q) => $q->where('number', 'like', $term)->orWhere('offline_number', 'like', $term)->orWhere('customer_name', 'like', $term));
            })
            ->when($filters['from'], fn (Builder $q, string $from) => $q->where('paid_at', '>=', $this->localDay($from)->utc()))
            ->when($filters['to'], fn (Builder $q, string $to) => $q->where('paid_at', '<', $this->localDay($to)->addDay()->utc()))
            ->when($filters['barber'], fn (Builder $q, int $barber) => $q->whereHas('items', fn (Builder $i) => $i->where('barber_id', $barber)))
            ->when($filters['method'], fn (Builder $q, int $method) => $q->whereHas('payments', fn (Builder $p) => $p->where('payment_method_id', $method)))
            ->when($filters['cashier'], fn (Builder $q, int $cashier) => $q->where('user_id', $cashier));

        $items = (clone $base)
            ->when($filters['status'] === 'paid', fn (Builder $q) => $q->whereNull('voided_at'))
            ->when($filters['status'] === 'void', fn (Builder $q) => $q->whereNotNull('voided_at'))
            ->with(['cashier:id,name', 'items:id,transaction_id,name,quantity,barber_name', 'payments:id,transaction_id,method_name,amount'])
            ->orderBy($sort, $direction)
            ->orderBy('id', $direction)
            ->paginate($filters['per_page'])
            ->onEachSide(1)
            ->withQueryString()
            ->through(fn (Transaction $t) => $this->row($t));

        $paid = (clone $base)->whereNull('voided_at');
        $count = (clone $paid)->count();
        $revenue = (int) (clone $paid)->sum('total');
        $voided = (clone $base)->whereNotNull('voided_at')->count();
        $period = $this->periodLabel($filters['from'], $filters['to']);
        $canReports = $request->user()->can('reports');

        return Inertia::render('Transactions/Index', [
            'items' => $items,
            'filters' => $filters,
            'perPageOptions' => self::PER_PAGE,
            // Omzet hanya untuk yang boleh melihat laporan (sama dengan Dashboard).
            'stats' => array_values(array_filter([
                ['label' => 'Transaksi', 'value' => number_format($count, 0, ',', '.'), 'tone' => 'slate', 'hint' => $period],
                $canReports ? ['label' => 'Omzet', 'value' => 'Rp '.number_format($revenue, 0, ',', '.'), 'tone' => 'emerald', 'hint' => 'Tanpa transaksi batal'] : null,
                $canReports ? ['label' => 'Rata-rata', 'value' => 'Rp '.number_format($count ? intdiv($revenue, $count) : 0, 0, ',', '.'), 'tone' => 'sky', 'hint' => 'Per transaksi'] : null,
                ['label' => 'Batal (void)', 'value' => number_format($voided, 0, ',', '.'), 'tone' => 'amber', 'hint' => $period],
            ])),
            'voidedCount' => $voided,
            'options' => [
                'barbers' => Barber::withTrashed()->orderBy('name')->get(['id', 'name'])->map(fn (Barber $b) => ['value' => (string) $b->id, 'label' => $b->name]),
                'methods' => PaymentMethod::withTrashed()->orderBy('name')->get(['id', 'name'])->map(fn (PaymentMethod $m) => ['value' => (string) $m->id, 'label' => $m->name]),
                'cashiers' => User::whereIn('id', Transaction::query()->select('user_id')->distinct())->orderBy('name')->get(['id', 'name'])
                    ->map(fn (User $u) => ['value' => (string) $u->id, 'label' => $u->name]),
            ],
            'today' => now(config('pos.timezone'))->toDateString(),
            'canVoid' => $request->user()->can('transactions.void'),
            'ownerVoidOnly' => $this->currentOutlet->role() !== OutletRole::Owner,
        ]);
    }

    /** Detail transaksi + data struk untuk modal & cetak ulang. */
    public function show(Request $request, Transaction $transaction): JsonResponse
    {
        return response()->json([
            'data' => [
                ...Receipt::from($transaction, $this->currentOutlet->get()),
                'void_block' => $this->voidBlock($request->user(), $transaction),
            ],
        ]);
    }

    /** Batalkan transaksi (tidak dihapus): tandai voided_at, voided_by, void_reason. */
    public function void(VoidTransactionRequest $request, Transaction $transaction, StockService $stock): JsonResponse
    {
        try {
            $result = DB::transaction(function () use ($request, $transaction, $stock) {
                // Kunci baris agar dua orang tidak membatalkan bersamaan.
                $locked = Transaction::whereKey($transaction->id)->lockForUpdate()->firstOrFail();

                if ($block = $this->voidBlock($request->user(), $locked)) {
                    return response()->json(['message' => $block], $locked->isVoided() ? 409 : 403);
                }

                $locked->forceFill([
                    'voided_at' => now(),
                    'voided_by' => $request->user()->id,
                    'void_reason' => $request->validated('reason'),
                ])->save();

                // Produk yang terjual dikembalikan ke stok.
                $productLines = $locked->items()->where('item_type', 'product')->get();
                $products = $stock->lock($productLines->pluck('item_id')->unique()->values()->all());
                foreach ($productLines as $line) {
                    if ($product = $products->get($line->item_id)) {
                        $stock->move($product, $line->quantity, StockMovementType::SaleVoid, $locked, $locked->number, 'Void: '.$locked->void_reason, $line->cost ?: null);
                    }
                }

                return $locked;
            });

            if ($result instanceof JsonResponse) {
                return $result;
            }

            return response()->json([
                'message' => "Transaksi {$result->number} dibatalkan.",
                'data' => [...Receipt::from($result, $this->currentOutlet->get()), 'void_block' => 'Transaksi ini sudah dibatalkan.'],
            ]);
        } catch (HttpExceptionInterface|ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Transaksi gagal dibatalkan. Silakan coba lagi.'], 500);
        }
    }

    /**
     * Alasan transaksi tidak bisa di-void oleh user ini, atau null jika boleh.
     * Owner: kapan saja. Admin: hanya transaksi hari ini. Kasir: tidak bisa.
     */
    private function voidBlock(User $user, Transaction $transaction): ?string
    {
        $tz = config('pos.timezone');

        return match (true) {
            $transaction->isVoided() => 'Transaksi ini sudah dibatalkan.',
            ! $user->can('transactions.void') => 'Hanya owner atau admin yang bisa membatalkan transaksi.',
            $this->currentOutlet->role() !== OutletRole::Owner
                && ! $transaction->paid_at->timezone($tz)->isSameDay(now($tz)) => 'Admin hanya bisa membatalkan transaksi hari ini. Hubungi owner untuk transaksi lama.',
            default => null,
        };
    }

    /** @return array<string, mixed> */
    private function row(Transaction $t): array
    {
        return [
            'id' => $t->id,
            'number' => $t->number,
            'paid_at' => $t->paid_at->toIso8601String(),
            'customer' => $t->customer_name,
            'cashier' => $t->cashier?->name,
            'total' => $t->total,
            'items' => $t->items->map(fn (TransactionItem $i) => $i->quantity > 1 ? "{$i->name} ×{$i->quantity}" : $i->name)->values(),
            'barbers' => $t->items->pluck('barber_name')->filter()->unique()->values(),
            'methods' => $t->payments->pluck('method_name')->values(),
            'offline' => $t->offline_number !== null,
            'sync_notes' => count($t->sync_notes ?? []),
            'voided' => $t->isVoided(),
            'void_reason' => $t->void_reason,
        ];
    }

    private function localDay(string $ymd): Carbon
    {
        return Carbon::createFromFormat('Y-m-d', $ymd, config('pos.timezone'))->startOfDay();
    }

    private function periodLabel(?string $from, ?string $to): string
    {
        $fmt = fn (string $d) => $this->localDay($d)->locale('id')->translatedFormat('j F Y');

        return match (true) {
            $from && $to && $from === $to => $fmt($from),
            $from && $to => $fmt($from).' – '.$fmt($to),
            (bool) $from => 'Sejak '.$fmt($from),
            (bool) $to => 'Sampai '.$fmt($to),
            default => 'Semua waktu',
        };
    }
}
