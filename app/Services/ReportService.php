<?php

namespace App\Services;

use App\Enums\PaymentType;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Perhitungan laporan untuk satu atau beberapa outlet (gabungan, khusus owner).
 *
 * Pemanggil WAJIB sudah memastikan user berhak atas $outletIds; query di sini sengaja memakai
 * query builder (tanpa global scope outlet) agar bisa menggabungkan beberapa outlet.
 *
 * Aturan angka:
 * - transaksi batal (void) tidak dihitung;
 * - omzet per baris memakai net_total (sudah dipotong diskon item & bagian diskon transaksi);
 * - HPP produk = cost (harga modal saat terjual) x jumlah;
 * - tanggal dikelompokkan menurut zona waktu outlet (config pos.timezone).
 */
class ReportService
{
    private string $tz;

    /** @param  list<int>  $outletIds */
    public function __construct(private array $outletIds, private CarbonImmutable $from, private CarbonImmutable $to)
    {
        $this->tz = config('pos.timezone');
    }

    /** @param  list<int>  $outletIds */
    public static function make(array $outletIds, string $from, string $to): self
    {
        $tz = config('pos.timezone');

        return new self($outletIds, CarbonImmutable::parse($from, $tz)->startOfDay(), CarbonImmutable::parse($to, $tz)->endOfDay());
    }

    private function transactions(): Builder
    {
        return DB::table('transactions as t')
            ->whereIn('t.outlet_id', $this->outletIds)
            ->whereNull('t.voided_at')
            ->whereBetween('t.paid_at', [$this->from->utc(), $this->to->utc()]);
    }

    private function items(): Builder
    {
        return $this->transactions()->join('transaction_items as i', 'i.transaction_id', '=', 't.id');
    }

    /** Ringkasan + per hari. @return array<string, mixed> */
    public function summary(): array
    {
        $tx = $this->transactions()->get(['t.id', 't.paid_at', 't.total', 't.item_discount', 't.discount_amount', 't.customer_id']);
        $lines = $this->items()->groupBy('i.transaction_id', 'i.item_type')
            ->get(['i.transaction_id', 'i.item_type', DB::raw('SUM(i.net_total) as net'), DB::raw('SUM(i.quantity) as qty')])
            ->groupBy('transaction_id');

        $days = [];
        for ($d = $this->from; $d->lte($this->to); $d = $d->addDay()) {
            $days[$d->toDateString()] = ['date' => $d->toDateString(), 'transactions' => 0, 'services' => 0, 'products' => 0, 'discount' => 0, 'total' => 0];
        }

        foreach ($tx as $t) {
            $day = CarbonImmutable::parse($t->paid_at, 'UTC')->setTimezone($this->tz)->toDateString();
            if (! isset($days[$day])) {
                continue;
            }
            $byType = ($lines[$t->id] ?? collect())->keyBy('item_type');
            $days[$day]['transactions']++;
            $days[$day]['services'] += (int) ($byType['service']->net ?? 0);
            $days[$day]['products'] += (int) ($byType['product']->net ?? 0);
            $days[$day]['discount'] += (int) $t->item_discount + (int) $t->discount_amount;
            $days[$day]['total'] += (int) $t->total;
        }

        $rows = collect($days)->values();
        $count = $tx->count();
        $total = (int) $tx->sum('total');

        return [
            'totals' => [
                'transactions' => $count,
                'total' => $total,
                'services' => (int) $rows->sum('services'),
                'products' => (int) $rows->sum('products'),
                'discount' => (int) $rows->sum('discount'),
                'average' => $count ? intdiv($total, $count) : 0,
                'customers' => $tx->whereNotNull('customer_id')->unique('customer_id')->count(),
            ],
            'days' => $rows->all(),
        ];
    }

    /** Per kapster: layanan, omzet, komisi. @return Collection<int, array<string, mixed>> */
    public function barbers(): Collection
    {
        return $this->items()->where('i.item_type', 'service')
            ->groupBy('i.barber_id', 'i.barber_name')
            ->orderByDesc(DB::raw('SUM(i.net_total)'))
            ->get([
                'i.barber_id', 'i.barber_name',
                DB::raw('SUM(i.quantity) as services'),
                DB::raw('COUNT(DISTINCT t.id) as transactions'),
                DB::raw('SUM(i.subtotal) as gross'),
                DB::raw('SUM(i.net_total) as revenue'),
                DB::raw('SUM(i.commission_amount) as commission'),
            ])
            // Nama bisa berubah: satukan per id (nama terakhir yang tercatat).
            ->groupBy(fn ($r) => $r->barber_id ?? 'none')
            ->map(fn (Collection $rows) => [
                'barber_id' => $rows->first()->barber_id,
                'name' => $rows->first()->barber_id ? $rows->last()->barber_name : 'Tanpa kapster',
                'services' => (int) $rows->sum('services'),
                'transactions' => (int) $rows->sum('transactions'),
                'gross' => (int) $rows->sum('gross'),
                'revenue' => (int) $rows->sum('revenue'),
                'commission' => (int) $rows->sum('commission'),
            ])
            ->sortByDesc('revenue')->values();
    }

    /** Per layanan / produk. @return Collection<int, array<string, mixed>> */
    public function itemsReport(): Collection
    {
        return $this->items()
            ->groupBy('i.item_type', 'i.item_id')
            ->get([
                'i.item_type', 'i.item_id',
                DB::raw('MAX(i.name) as name'),
                DB::raw('SUM(i.quantity) as quantity'),
                DB::raw('SUM(i.net_total) as revenue'),
                DB::raw('SUM(i.cost * i.quantity) as cost'),
            ])
            ->map(fn ($r) => [
                'type' => $r->item_type,
                'name' => $r->name,
                'quantity' => (int) $r->quantity,
                'revenue' => (int) $r->revenue,
                'cost' => $r->item_type === 'product' ? (int) $r->cost : null,
                'profit' => $r->item_type === 'product' ? (int) $r->revenue - (int) $r->cost : null,
            ])
            ->sortByDesc('revenue')->values();
    }

    /** Per metode bayar (tunai bersih setelah kembalian). @return Collection<int, array<string, mixed>> */
    public function payments(): Collection
    {
        $rows = $this->transactions()->join('transaction_payments as p', 'p.transaction_id', '=', 't.id')
            ->groupBy('p.method_name', 'p.type')
            ->get(['p.method_name', 'p.type', DB::raw('COUNT(DISTINCT t.id) as transactions'), DB::raw('SUM(p.amount) as amount')]);
        $change = (int) $this->transactions()->sum('t.change_amount');
        $cashTotal = (int) $rows->where('type', PaymentType::Cash->value)->sum('amount');

        return $rows->map(function ($r) use ($change, $cashTotal) {
            $amount = (int) $r->amount;
            // Kembalian dibagi ke metode tunai secara proporsional (umumnya hanya satu metode tunai).
            if ($r->type === PaymentType::Cash->value && $cashTotal > 0) {
                $amount -= (int) round($change * $amount / $cashTotal);
            }

            return [
                'name' => $r->method_name,
                'type' => $r->type,
                'type_label' => PaymentType::tryFrom($r->type)?->label() ?? $r->type,
                'transactions' => (int) $r->transactions,
                'amount' => $amount,
            ];
        })->sortByDesc('amount')->values();
    }

    /**
     * Laba rugi sederhana. Kolom tanggal (spent_on, purchased_on) dibandingkan dengan >= / < hari berikutnya
     * agar tetap benar walau tersimpan sebagai "Y-m-d 00:00:00".
     *
     * @return array<string, mixed>
     */
    public function profit(): array
    {
        $byType = $this->items()->groupBy('i.item_type')
            ->get(['i.item_type', DB::raw('SUM(i.net_total) as revenue'), DB::raw('SUM(i.cost * i.quantity) as cost'), DB::raw('SUM(i.commission_amount) as commission')])
            ->keyBy('item_type');

        $services = (int) ($byType['service']->revenue ?? 0);
        $products = (int) ($byType['product']->revenue ?? 0);
        $cogs = (int) ($byType['product']->cost ?? 0);
        $commission = (int) $byType->sum('commission');

        $expenses = DB::table('expenses')
            ->whereIn('outlet_id', $this->outletIds)->whereNull('deleted_at')
            ->where('spent_on', '>=', $this->from->toDateString())->where('spent_on', '<', $this->to->addDay()->toDateString())
            ->groupBy('category_name')->orderByDesc(DB::raw('SUM(amount)'))
            ->get(['category_name', DB::raw('SUM(amount) as amount')])
            ->map(fn ($r) => ['name' => $r->category_name, 'amount' => (int) $r->amount]);
        $expenseTotal = (int) $expenses->sum('amount');

        $purchases = (int) DB::table('purchases')->whereIn('outlet_id', $this->outletIds)->whereNull('voided_at')
            ->where('purchased_on', '>=', $this->from->toDateString())->where('purchased_on', '<', $this->to->addDay()->toDateString())->sum('total');

        // Hutang supplier saat ini (sisa pembelian yang belum dibayar, tidak tergantung periode).
        $payables = (int) DB::table('purchases')->whereIn('outlet_id', $this->outletIds)->whereNull('voided_at')
            ->whereColumn('paid_amount', '<', 'total')->sum(DB::raw('total - paid_amount'));

        // Pemasukan di luar POS: pendapatan lain ikut laba; modal/setoran owner hanya catatan (bukan laba).
        $incomes = DB::table('incomes')
            ->whereIn('outlet_id', $this->outletIds)->whereNull('deleted_at')
            ->where('received_on', '>=', $this->from->toDateString())->where('received_on', '<', $this->to->addDay()->toDateString())
            ->groupBy('kind')->pluck(DB::raw('SUM(amount)'), 'kind');
        $otherIncome = (int) ($incomes['other'] ?? 0);

        $revenue = $services + $products;
        $gross = $revenue - $cogs;
        $net = $gross + $otherIncome - $commission - $expenseTotal;

        return [
            'services' => $services,
            'products' => $products,
            'revenue' => $revenue,
            'cogs' => $cogs,
            'gross_profit' => $gross,
            'commission' => $commission,
            'expenses' => $expenses->values()->all(),
            'expense_total' => $expenseTotal,
            'other_income' => $otherIncome,
            'capital' => (int) ($incomes['capital'] ?? 0),
            'net_profit' => $net,
            'margin' => $revenue ? round($net / $revenue * 100, 1) : 0,
            'purchases' => $purchases,
            'payables' => $payables,
        ];
    }

    /** Ringkasan per outlet (untuk laporan gabungan). @return Collection<int, array<string, mixed>> */
    public function perOutlet(): Collection
    {
        return $this->transactions()->join('outlets as o', 'o.id', '=', 't.outlet_id')
            ->groupBy('o.id', 'o.name', 'o.code')
            ->get(['o.name', 'o.code', DB::raw('COUNT(*) as transactions'), DB::raw('SUM(t.total) as total')])
            ->map(fn ($r) => ['name' => $r->name, 'code' => $r->code, 'transactions' => (int) $r->transactions, 'total' => (int) $r->total])
            ->sortByDesc('total')->values();
    }
}
