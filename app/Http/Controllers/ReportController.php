<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ListsRecords;
use App\Models\Outlet;
use App\Services\CurrentOutletService;
use App\Services\ReportService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Common\Entity\Style\Style;
use OpenSpout\Writer\XLSX\Writer;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/**
 * Laporan: penjualan per hari, kapster & komisi, layanan/produk, metode bayar, laba rugi.
 *
 * - Admin & owner: outlet aktif. Laba rugi hanya untuk yang punya reports.sensitive (owner).
 * - Owner yang memiliki lebih dari satu outlet bisa memilih "Semua outlet saya" (gabungan).
 */
class ReportController extends Controller
{
    use ListsRecords;

    private const TABS = ['summary', 'barbers', 'items', 'payments', 'profit'];

    public function __construct(private CurrentOutletService $currentOutlet) {}

    public function index(Request $request): Response
    {
        $params = $this->params($request);
        $report = ReportService::make($params['outlet_ids'], $params['from'], $params['to']);

        return Inertia::render('Reports/Index', [
            'filters' => collect($params)->except('outlet_ids')->all(),
            'summary' => $report->summary(),
            'data' => match ($params['tab']) {
                'barbers' => $report->barbers(),
                'items' => $report->itemsReport(),
                'payments' => $report->payments(),
                'profit' => $report->profit(),
                default => $params['scope'] === 'all' ? $report->perOutlet() : null,
            },
            'canSensitive' => $request->user()->can('reports.sensitive'),
            'ownedOutlets' => $this->ownedOutlets($request)->map(fn (Outlet $o) => $o->only(['id', 'name', 'code']))->values(),
            'outletName' => $params['scope'] === 'all' ? 'Semua outlet saya' : $this->currentOutlet->get()->name,
            'today' => now(config('pos.timezone'))->toDateString(),
        ]);
    }

    /** Unduh laporan tab aktif sebagai Excel (.xlsx). */
    public function export(Request $request): StreamedResponse
    {
        $params = $this->params($request);
        $report = ReportService::make($params['outlet_ids'], $params['from'], $params['to']);
        $outlet = $params['scope'] === 'all' ? 'Semua outlet' : $this->currentOutlet->get()->name;
        [$title, $header, $rows] = $this->sheet($params['tab'], $report);
        $filename = str($title.' '.$outlet.' '.$params['from'].' sd '.$params['to'])->slug().'.xlsx';

        return response()->streamDownload(function () use ($title, $header, $rows, $outlet, $params) {
            try {
                $writer = new Writer;
                $writer->openToFile('php://output');
                $bold = (new Style)->withFontBold(true);
                // detectFormulas: false → teks seperti "=..." dari input user tidak dieksekusi sebagai rumus.
                $writer->addRow(Row::fromValuesWithStyle([$title], $bold, detectFormulas: false));
                $writer->addRow(Row::fromValues([$outlet.' · '.$this->periodLabel($params['from'], $params['to'])], detectFormulas: false));
                $writer->addRow(Row::fromValues([]));
                $writer->addRow(Row::fromValuesWithStyle($header, $bold, detectFormulas: false));
                foreach ($rows as $row) {
                    $writer->addRow(Row::fromValues($row, detectFormulas: false));
                }
                $writer->close();
            } catch (Throwable $e) {
                report($e);
            }
        }, $filename, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }

    /**
     * Parameter laporan yang sudah divalidasi (whitelist).
     *
     * @return array{tab: string, from: string, to: string, scope: string, outlet_ids: list<int>}
     */
    private function params(Request $request): array
    {
        $today = now(config('pos.timezone'))->toDateString();
        $from = $this->dateParam($request, 'from') ?? now(config('pos.timezone'))->startOfMonth()->toDateString();
        $to = $this->dateParam($request, 'to') ?? $today;
        if ($from > $to) {
            [$from, $to] = [$to, $from];
        }
        // Batasi rentang agar query tetap ringan (maks ~2 tahun).
        if (CarbonImmutable::parse($from)->diffInDays(CarbonImmutable::parse($to)) > 731) {
            $from = CarbonImmutable::parse($to)->subDays(731)->toDateString();
        }

        $tab = $this->choice($request, 'tab', self::TABS) ?? 'summary';
        if ($tab === 'profit' && ! $request->user()->can('reports.sensitive')) {
            abort(403, 'Laporan laba rugi khusus owner.');
        }

        $owned = $this->ownedOutlets($request);
        $all = $request->query('scope') === 'all' && $owned->count() > 1;

        return [
            'tab' => $tab,
            'from' => $from,
            'to' => $to,
            'scope' => $all ? 'all' : 'outlet',
            'outlet_ids' => $all ? $owned->pluck('id')->map(fn ($id) => (int) $id)->all() : [$this->currentOutlet->id()],
        ];
    }

    /** Outlet di mana user adalah owner aktif (untuk laporan gabungan). */
    private function ownedOutlets(Request $request)
    {
        return $request->user()->can('reports.sensitive')
            ? $request->user()->ownedOutlets()->where('outlets.is_active', true)->orderBy('outlets.name')->get(['outlets.id', 'outlets.name', 'outlets.code'])
            : collect();
    }

    /** @return array{0: string, 1: list<string>, 2: list<list<mixed>>} */
    private function sheet(string $tab, ReportService $report): array
    {
        return match ($tab) {
            'barbers' => ['Laporan Kapster & Komisi', ['Kapster', 'Jumlah layanan', 'Transaksi', 'Omzet layanan', 'Komisi'],
                $report->barbers()->map(fn ($r) => [$r['name'], $r['services'], $r['transactions'], $r['revenue'], $r['commission']])->all()],
            'items' => ['Laporan Layanan & Produk', ['Jenis', 'Nama', 'Terjual', 'Omzet', 'HPP', 'Laba kotor'],
                $report->itemsReport()->map(fn ($r) => [$r['type'] === 'service' ? 'Layanan' : 'Produk', $r['name'], $r['quantity'], $r['revenue'], $r['cost'] ?? '', $r['profit'] ?? ''])->all()],
            'payments' => ['Laporan Metode Bayar', ['Metode', 'Jenis', 'Transaksi', 'Jumlah'],
                $report->payments()->map(fn ($r) => [$r['name'], $r['type_label'], $r['transactions'], $r['amount']])->all()],
            'profit' => $this->profitSheet($report->profit()),
            default => ['Laporan Penjualan Harian', ['Tanggal', 'Transaksi', 'Layanan', 'Produk', 'Diskon', 'Total'],
                collect($report->summary()['days'])->map(fn ($d) => [$d['date'], $d['transactions'], $d['services'], $d['products'], $d['discount'], $d['total']])->all()],
        };
    }

    /** @param  array<string, mixed>  $p */
    private function profitSheet(array $p): array
    {
        $rows = [
            ['Penjualan layanan', $p['services']],
            ['Penjualan produk', $p['products']],
            ['Total penjualan bersih', $p['revenue']],
            ['HPP produk', -$p['cogs']],
            ['Laba kotor', $p['gross_profit']],
            ...($p['other_income'] ? [['Pendapatan lain', $p['other_income']]] : []),
            ['Komisi kapster', -$p['commission']],
            ...collect($p['expenses'])->map(fn ($e) => ['Pengeluaran: '.$e['name'], -$e['amount']])->all(),
            ['Laba bersih', $p['net_profit']],
            [],
            ['Catatan: pembelian stok (bukan biaya)', $p['purchases']],
            ['Hutang supplier saat ini', $p['payables']],
            ['Catatan: modal / setoran owner (bukan laba)', $p['capital']],
        ];

        return ['Laporan Laba Rugi', ['Keterangan', 'Jumlah (Rp)'], $rows];
    }
}
