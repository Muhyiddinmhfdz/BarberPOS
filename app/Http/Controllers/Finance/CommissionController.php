<?php

namespace App\Http\Controllers\Finance;

use App\Http\Controllers\Concerns\ListsRecords;
use App\Http\Controllers\Controller;
use App\Http\Requests\Commissions\PayCommissionRequest;
use App\Http\Requests\Transactions\VoidTransactionRequest;
use App\Models\Barber;
use App\Models\CommissionPayment;
use App\Models\CommissionPaymentItem;
use App\Services\CommissionService;
use App\Support\FundSource;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/** Komisi kapster: yang belum dibayar per periode, bayar, riwayat pembayaran, dan pembatalan. */
class CommissionController extends Controller
{
    use ListsRecords;

    public function __construct(private CommissionService $commissions) {}

    public function index(Request $request): Response
    {
        [$from, $to] = $this->period($request);
        $due = $this->commissions->due($from, $to);
        $payable = $due->where('total', '>', 0);

        return Inertia::render('Commissions/Index', [
            'rows' => $due->map(fn (array $row) => Arr::except($row, 'lines')),
            'filters' => ['from' => $from, 'to' => $to],
            'stats' => [
                ['label' => 'Belum dibayar', 'value' => $this->rupiah($payable->sum('total')), 'tone' => 'amber', 'hint' => $payable->count().' kapster · '.$this->periodLabel($from, $to)],
                ['label' => 'Koreksi', 'value' => $this->rupiah($due->sum('correction')), 'tone' => 'sky', 'hint' => 'Void / transaksi terlambat masuk'],
                ['label' => 'Sebelum periode ini', 'value' => $this->rupiah($due->sum('older')), 'tone' => 'slate', 'hint' => 'Belum dibayar, di luar pilihan tanggal'],
            ],
            'banks' => FundSource::banks(),
            'today' => $this->today(),
        ]);
    }

    /** Rincian transaksi yang membentuk komisi satu kapster. */
    public function show(Request $request, Barber $barber): JsonResponse
    {
        [$from, $to] = $this->period($request);

        return response()->json(['data' => $this->commissions->due($from, $to, $barber->id)->first()]);
    }

    public function pay(PayCommissionRequest $request, Barber $barber): JsonResponse
    {
        try {
            $payment = $this->commissions->pay($barber, $request->validated(), $request->user());

            return response()->json([
                'message' => 'Komisi '.$payment->barber_name.' '.$this->rupiah($payment->amount).' sudah dicatat dibayar.',
                'data' => $this->row($payment),
            ], 201);
        } catch (HttpExceptionInterface|ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Pembayaran komisi gagal disimpan. Silakan coba lagi.'], 500);
        }
    }

    public function payments(Request $request): Response
    {
        [$sort, $direction] = $this->sorting($request, ['paid_on', 'amount', 'barber_name'], 'paid_on');
        $filters = [
            'search' => $this->searchTerm($request),
            'status' => $this->choice($request, 'status', ['active', 'void']),
            'barber' => $this->idParam($request, 'barber'),
            'from' => $this->dateParam($request, 'from'),
            'to' => $this->dateParam($request, 'to'),
            'sort' => $sort,
            'direction' => $direction,
            'per_page' => $this->perPage($request),
            'trashed' => false,
        ];

        $items = CommissionPayment::query()
            ->when($filters['search'] !== '', function (Builder $q) use ($filters) {
                $term = '%'.addcslashes($filters['search'], '%_\\').'%';
                $q->where(fn (Builder $q) => $q->where('barber_name', 'like', $term)->orWhere('notes', 'like', $term)->orWhere('bank_label', 'like', $term));
            })
            ->when($filters['status'] === 'active', fn (Builder $q) => $q->whereNull('voided_at'))
            ->when($filters['status'] === 'void', fn (Builder $q) => $q->whereNotNull('voided_at'))
            ->when($filters['barber'], fn (Builder $q, int $id) => $q->where('barber_id', $id))
            ->when($filters['from'], fn (Builder $q, string $d) => $q->whereDate('paid_on', '>=', $d))
            ->when($filters['to'], fn (Builder $q, string $d) => $q->whereDate('paid_on', '<=', $d))
            ->with('user:id,name')
            ->orderBy($sort, $direction)->orderBy('id', $direction);

        return Inertia::render('Commissions/Payments', [
            'items' => $this->paginate($items, $filters['per_page'], fn (CommissionPayment $p) => $this->row($p)),
            'filters' => $filters,
            'perPageOptions' => $this->perPageOptions,
            'options' => [
                'barbers' => Barber::withTrashed()->orderBy('name')->get(['id', 'name'])->map(fn (Barber $b) => ['value' => $b->id, 'label' => $b->name]),
            ],
            'today' => $this->today(),
        ]);
    }

    public function showPayment(CommissionPayment $payment): JsonResponse
    {
        return response()->json(['data' => $this->detail($payment)]);
    }

    public function void(VoidTransactionRequest $request, CommissionPayment $payment): JsonResponse
    {
        try {
            $payment = $this->commissions->void($payment, $request->validated('reason'), $request->user());

            return response()->json([
                'message' => 'Pembayaran '.$this->rupiah($payment->amount).' dibatalkan. Komisinya kembali belum dibayar.',
                'data' => $this->detail($payment),
            ]);
        } catch (HttpExceptionInterface|ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Pembayaran komisi gagal dibatalkan. Silakan coba lagi.'], 500);
        }
    }

    /**
     * Periode dari URL; default bulan ini sampai hari ini.
     *
     * @return array{0: string, 1: string}
     */
    private function period(Request $request): array
    {
        $today = $this->today();
        $to = min($this->dateParam($request, 'to') ?? $today, $today);
        $from = $this->dateParam($request, 'from') ?? substr($to, 0, 8).'01';

        return [min($from, $to), $to];
    }

    private function today(): string
    {
        return now(config('pos.timezone'))->toDateString();
    }

    /** @return array<string, mixed> */
    private function row(CommissionPayment $p): array
    {
        return [
            'id' => $p->id,
            'barber' => $p->barber_name,
            'period_from' => $p->period_from->toDateString(),
            'period_to' => $p->period_to->toDateString(),
            'amount' => $p->amount,
            'paid_on' => $p->paid_on->toDateString(),
            'source' => FundSource::label($p->paid_from, $p->bank_label),
            'notes' => $p->notes,
            'user' => $p->user?->name,
            'voided' => $p->isVoided(),
            'void_reason' => $p->void_reason,
        ];
    }

    /** @return array<string, mixed> */
    private function detail(CommissionPayment $p): array
    {
        $p->loadMissing(['user:id,name', 'voider:id,name', 'items' => fn ($q) => $q->orderBy('id')->with('transactionItem.transaction')]);

        return [
            ...$this->row($p),
            'created_at' => $p->created_at->toIso8601String(),
            'voided_at' => $p->voided_at?->toIso8601String(),
            'voided_by' => $p->voider?->name,
            'lines' => $p->items->map(function (CommissionPaymentItem $i) use ($p) {
                $date = $i->transactionItem->transaction->paid_at->copy()->timezone(config('pos.timezone'))->toDateString();
                $inPeriod = $date >= $p->period_from->toDateString() && $date <= $p->period_to->toDateString();

                return [
                    'item_id' => $i->transaction_item_id,
                    'transaction_id' => $i->transactionItem->transaction_id,
                    'net_total' => $i->transactionItem->net_total,
                    'percent' => (float) $i->transactionItem->barber_commission_percent,
                    'amount' => $i->amount,
                    'kind' => $inPeriod && $i->amount > 0 ? 'period' : 'correction',
                    'reason' => match (true) {
                        $i->amount < 0 => 'Potongan transaksi yang di-void',
                        ! $inPeriod => 'Koreksi periode sebelumnya',
                        default => null,
                    },
                    'date' => $date,
                    'number' => $i->transactionItem->transaction->number,
                    'name' => $i->transactionItem->name,
                ];
            })->values(),
        ];
    }
}
