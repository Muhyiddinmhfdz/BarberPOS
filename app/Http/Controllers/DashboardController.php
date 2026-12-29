<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Transaction;
use App\Services\CashService;
use App\Services\CurrentOutletService;
use App\Services\ReportService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Dashboard outlet aktif: hari ini vs kemarin, grafik 7/30 hari, kapster tersibuk,
 * transaksi terakhir, stok menipis, status kas. Angka omzet hanya untuk yang boleh melihat laporan.
 */
class DashboardController extends Controller
{
    public function __invoke(Request $request, CurrentOutletService $currentOutlet, CashService $cash): Response
    {
        $user = $request->user();
        $outlet = $currentOutlet->get();
        $ids = [$outlet->id];
        $tz = config('pos.timezone');
        $today = now($tz)->toDateString();
        $yesterday = now($tz)->subDay()->toDateString();
        $range = in_array((int) $request->query('days'), [7, 30], true) ? (int) $request->query('days') : 7;
        $canReports = $user->can('reports');

        $todayReport = ReportService::make($ids, $today, $today);
        $todayTotals = $todayReport->summary()['totals'];
        $yesterdayTotals = ReportService::make($ids, $yesterday, $yesterday)->summary()['totals'];
        $keep = fn (array $t) => $canReports ? $t : ['transactions' => $t['transactions'], 'customers' => $t['customers']];

        $session = $cash->current();
        $products = Product::query()->where('is_active', true)->whereColumn('stock', '<=', 'min_stock');

        return Inertia::render('Dashboard', [
            'account' => ['name' => $user->name],
            'outletDetail' => $outlet->only(['id', 'name', 'code']),
            'today' => $today,
            'range' => $range,
            'kpi' => ['today' => $keep($todayTotals), 'yesterday' => $keep($yesterdayTotals)],
            'chart' => $canReports
                ? collect(ReportService::make($ids, now($tz)->subDays($range - 1)->toDateString(), $today)->summary()['days'])
                    ->map(fn ($d) => ['date' => $d['date'], 'total' => $d['total'], 'transactions' => $d['transactions']])->all()
                : null,
            'barbers' => $todayReport->barbers()->take(5)->map(fn ($b) => [
                'name' => $b['name'],
                'services' => $b['services'],
                'revenue' => $canReports ? $b['revenue'] : null,
            ])->values(),
            'latest' => Transaction::query()->latest('paid_at')->limit(6)
                ->get(['id', 'number', 'customer_name', 'total', 'paid_at', 'voided_at'])
                ->map(fn (Transaction $t) => [
                    'id' => $t->id,
                    'number' => $t->number,
                    'customer' => $t->customer_name,
                    'total' => (int) $t->total,
                    'paid_at' => $t->paid_at?->toIso8601String(),
                    'voided' => $t->voided_at !== null,
                ]),
            'lowStock' => $user->can('stocks')
                ? [
                    'count' => (clone $products)->count(),
                    'items' => $products->orderBy('stock')->limit(5)->get(['id', 'name', 'stock', 'min_stock'])
                        ->map(fn (Product $p) => ['id' => $p->id, 'name' => $p->name, 'stock' => (int) $p->stock, 'min_stock' => (int) $p->min_stock]),
                ]
                : null,
            'cash' => $session ? [
                'open' => true,
                'opened_at' => $session->opened_at->toIso8601String(),
                'expected' => $canReports ? $cash->summary($session)['expected'] : null,
            ] : ['open' => false, 'must_open' => $cash->mustBeOpenedBy($user)],
        ]);
    }
}
