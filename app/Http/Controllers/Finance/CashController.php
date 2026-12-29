<?php

namespace App\Http\Controllers\Finance;

use App\Http\Controllers\Concerns\ListsRecords;
use App\Http\Controllers\Controller;
use App\Http\Requests\Cash\CashMovementRequest;
use App\Http\Requests\Cash\CloseCashRequest;
use App\Http\Requests\Cash\OpenCashRequest;
use App\Models\CashMovement;
use App\Models\CashSession;
use App\Services\CashService;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/** Kas laci: buka (modal awal), kas masuk/keluar, tutup (hitung uang fisik), riwayat sesi. */
class CashController extends Controller
{
    use ListsRecords;

    public function __construct(private CashService $cash) {}

    public function index(Request $request): Response
    {
        [$sort, $direction] = $this->sorting($request, ['opened_at', 'difference'], 'opened_at');
        $filters = [
            'search' => '',
            'status' => $this->choice($request, 'status', ['short', 'over']),
            'from' => $this->dateParam($request, 'from'),
            'to' => $this->dateParam($request, 'to'),
            'sort' => $sort,
            'direction' => $direction,
            'per_page' => $this->perPage($request),
            'trashed' => false,
        ];

        $base = CashSession::query()->whereNotNull('closed_at');
        $this->whereLocalDates($base, 'opened_at', $filters['from'], $filters['to']);
        $history = (clone $base)
            ->when($filters['status'] === 'short', fn (Builder $q) => $q->where('difference', '<', 0))
            ->when($filters['status'] === 'over', fn (Builder $q) => $q->where('difference', '>', 0))
            ->with(['opener:id,name', 'closer:id,name'])
            ->orderBy($sort, $direction)->orderBy('id', $direction);

        $current = $this->cash->current();

        return Inertia::render('Cash/Index', [
            'current' => $current ? $this->detail($current) : null,
            'items' => $this->paginate($history, $filters['per_page'], fn (CashSession $s) => $this->row($s)),
            'filters' => $filters,
            'perPageOptions' => $this->perPageOptions,
            'counts' => [
                'short' => (clone $base)->where('difference', '<', 0)->count(),
                'over' => (clone $base)->where('difference', '>', 0)->count(),
            ],
            'stats' => [
                ['label' => 'Sesi ditutup', 'value' => (clone $base)->count(), 'tone' => 'slate', 'hint' => $this->periodLabel($filters['from'], $filters['to'])],
                ['label' => 'Total kurang', 'value' => $this->rupiah(abs((int) (clone $base)->where('difference', '<', 0)->sum('difference'))), 'tone' => 'amber', 'hint' => 'Uang laci kurang dari catatan'],
                ['label' => 'Total lebih', 'value' => $this->rupiah((int) (clone $base)->where('difference', '>', 0)->sum('difference')), 'tone' => 'sky', 'hint' => 'Uang laci lebih dari catatan'],
            ],
            'today' => now(config('pos.timezone'))->toDateString(),
            'requireCash' => (bool) currentOutlet()->setting('require_cash_session'),
        ]);
    }

    public function show(CashSession $cashSession): JsonResponse
    {
        return response()->json(['data' => $this->detail($cashSession)]);
    }

    public function open(OpenCashRequest $request): JsonResponse
    {
        return $this->attempt(function () use ($request) {
            if ($offline = $request->validated('offline')) {
                $session = $this->cash->openOffline($request->validated('opening_cash'), $request->validated('notes'), $offline, $request->user());

                return [$session->uuid === $offline['uuid'] ? 'Pembukaan kas offline terkirim.' : 'Kas ternyata sudah dibuka dari perangkat lain. Kas yang sudah ada dipakai.', $session];
            }

            $session = $this->cash->open($request->validated('opening_cash'), $request->validated('notes'), $request->user());

            return ['Kas dibuka dengan modal '.$this->rupiah($session->opening_cash).'.', $session, 201];
        }, 'Kas gagal dibuka. Silakan coba lagi.');
    }

    public function movement(CashMovementRequest $request): JsonResponse
    {
        return $this->attempt(function () use ($request) {
            $session = $this->cash->current() ?? abort(409, 'Kas belum dibuka.');
            $m = $this->cash->movement($session, $request->validated('type'), $request->validated('amount'), $request->validated('description'), $request->user());

            return [($m->type === 'in' ? 'Kas masuk ' : 'Kas keluar ').$this->rupiah($m->amount).' dicatat.', $session];
        }, 'Kas masuk/keluar gagal dicatat. Silakan coba lagi.');
    }

    public function close(CloseCashRequest $request): JsonResponse
    {
        return $this->attempt(function () use ($request) {
            $session = $this->cash->current() ?? abort(409, 'Tidak ada kas yang sedang dibuka.');
            $session = $this->cash->close($session, $request->validated('counted_cash'), $request->validated('notes'), $request->user());
            $diff = $session->difference;
            $note = $diff === 0 ? 'Uang laci pas.' : ($diff < 0 ? 'Kurang '.$this->rupiah(-$diff).'.' : 'Lebih '.$this->rupiah($diff).'.');

            return ["Kas ditutup. {$note}", $session];
        }, 'Kas gagal ditutup. Silakan coba lagi.');
    }

    /** @param  Closure(): array{0: string, 1: CashSession, 2?: int}  $action */
    private function attempt(Closure $action, string $failure): JsonResponse
    {
        try {
            [$message, $session, $status] = $action() + [2 => 200];

            return response()->json(['message' => $message, 'data' => $this->detail($session->fresh())], $status);
        } catch (HttpExceptionInterface|ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => $failure], 500);
        }
    }

    /** @return array<string, mixed> */
    private function row(CashSession $s): array
    {
        return [
            'id' => $s->id,
            'opened_at' => $s->opened_at->toIso8601String(),
            'closed_at' => $s->closed_at?->toIso8601String(),
            'opened_by' => $s->opener?->name,
            'closed_by' => $s->closer?->name,
            'opening_cash' => $s->opening_cash,
            'expected_cash' => $s->expected_cash,
            'counted_cash' => $s->counted_cash,
            'difference' => $s->difference,
            'open' => $s->isOpen(),
        ];
    }

    /** @return array<string, mixed> */
    private function detail(CashSession $s): array
    {
        $s->loadMissing(['opener:id,name', 'closer:id,name', 'movements.user:id,name']);

        return [
            ...$this->row($s),
            'opening_notes' => $s->opening_notes,
            'closing_notes' => $s->closing_notes,
            'summary' => $this->cash->summary($s),
            'movements' => $s->movements->sortByDesc('id')->values()->map(fn (CashMovement $m) => [
                'id' => $m->id,
                'type' => $m->type,
                'amount' => $m->amount,
                'description' => $m->description,
                'user' => $m->user?->name,
                'created_at' => $m->created_at->toIso8601String(),
            ]),
        ];
    }
}
