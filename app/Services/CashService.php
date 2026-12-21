<?php

namespace App\Services;

use App\Enums\MoneySource;
use App\Enums\PaymentType;
use App\Models\CashMovement;
use App\Models\CashSession;
use App\Models\Expense;
use App\Models\Income;
use App\Models\Outlet;
use App\Models\PurchasePayment;
use App\Models\Transaction;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/**
 * Kas laci per outlet: satu sesi terbuka dalam satu waktu.
 *
 * Uang yang seharusnya ada di laci =
 *   modal awal
 * + penjualan tunai (uang tunai diterima - kembalian) yang dibayar selama sesi dan tidak di-void
 * - refund tunai transaksi lama yang di-void selama sesi
 * + kas masuk manual - kas keluar manual
 * - pengeluaran & pembelian yang dibayar dari kas laci selama sesi
 */
class CashService
{
    public function __construct(private CurrentOutletService $currentOutlet) {}

    public function current(): ?CashSession
    {
        return CashSession::whereNull('closed_at')->latest('opened_at')->first();
    }

    public function open(int $openingCash, ?string $notes, User $user): CashSession
    {
        return DB::transaction(function () use ($openingCash, $notes, $user) {
            Outlet::whereKey($this->currentOutlet->id())->lockForUpdate()->first();

            if ($this->current()) {
                abort(409, 'Kas sudah dibuka. Tutup kas yang sedang berjalan dulu.');
            }

            $session = new CashSession;
            $session->forceFill([
                'opened_by' => $user->id,
                'opened_at' => now(),
                'opening_cash' => $openingCash,
                'opening_notes' => $notes,
            ])->save();

            return $session;
        });
    }

    public function movement(CashSession $session, string $type, int $amount, string $description, User $user): CashMovement
    {
        abort_unless($session->isOpen(), 409, 'Sesi kas ini sudah ditutup.');

        return $session->movements()->forceCreate([
            'outlet_id' => $session->outlet_id,
            'type' => $type,
            'amount' => $amount,
            'description' => $description,
            'user_id' => $user->id,
        ]);
    }

    public function close(CashSession $session, int $counted, ?string $notes, User $user): CashSession
    {
        return DB::transaction(function () use ($session, $counted, $notes, $user) {
            $locked = CashSession::whereKey($session->id)->lockForUpdate()->firstOrFail();
            abort_unless($locked->isOpen(), 409, 'Sesi kas ini sudah ditutup.');

            $now = now();
            $summary = $this->summary($locked, $now);

            $locked->forceFill([
                'closed_by' => $user->id,
                'closed_at' => $now,
                'expected_cash' => $summary['expected'],
                'counted_cash' => $counted,
                'difference' => $counted - $summary['expected'],
                'summary' => $summary,
                'closing_notes' => $notes,
            ])->save();

            return $locked;
        });
    }

    /**
     * Rincian uang tunai selama sesi (sampai $until, default sekarang).
     *
     * @return array<string, int>
     */
    public function summary(CashSession $session, ?CarbonInterface $until = null): array
    {
        if (! $session->isOpen() && $session->summary) {
            return $session->summary;
        }

        $from = $session->opened_at;
        $until ??= now();

        // Tunai bersih per transaksi = pembayaran tunai - kembalian.
        $cashOf = fn ($query) => (int) DB::table('transaction_payments as p')
            ->join('transactions as t', 't.id', '=', 'p.transaction_id')
            ->where('p.type', PaymentType::Cash->value)
            ->whereIn('t.id', (clone $query)->select('id'))
            ->sum('p.amount')
            - (int) (clone $query)->sum('change_amount');

        $sales = Transaction::query()->whereBetween('paid_at', [$from, $until])->whereNull('voided_at');
        $refunds = Transaction::query()->whereBetween('voided_at', [$from, $until])->where('paid_at', '<', $from);
        $count = (clone $sales)->count();

        $movements = CashMovement::where('cash_session_id', $session->id)->get();
        $expenses = (int) Expense::where('paid_from', MoneySource::CashDrawer)->whereBetween('created_at', [$from, $until])->sum('amount');
        // Pemasukan (modal / pendapatan lain) yang diterima ke akun kas.
        $incomes = (int) Income::where('received_to', MoneySource::CashDrawer)->whereBetween('created_at', [$from, $until])->sum('amount');
        // Pembayaran ke supplier dari kas laci (dicatat terpisah dari pembeliannya).
        $purchases = (int) PurchasePayment::where('paid_from', MoneySource::CashDrawer)->whereNull('voided_at')->whereBetween('created_at', [$from, $until])->sum('amount');

        $row = [
            'opening' => $session->opening_cash,
            'cash_sales' => $cashOf(clone $sales),
            'transactions' => $count,
            'refunds' => $cashOf(clone $refunds),
            'cash_in' => (int) $movements->where('type', 'in')->sum('amount'),
            'cash_out' => (int) $movements->where('type', 'out')->sum('amount'),
            'incomes' => $incomes,
            'expenses' => $expenses,
            'purchases' => $purchases,
        ];

        $row['expected'] = $row['opening'] + $row['cash_sales'] - $row['refunds'] + $row['cash_in'] + $row['incomes'] - $row['cash_out'] - $row['expenses'] - $row['purchases'];

        return $row;
    }
}
