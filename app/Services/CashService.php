<?php

namespace App\Services;

use App\Enums\MoneySource;
use App\Enums\OutletRole;
use App\Enums\PaymentType;
use App\Models\CashMovement;
use App\Models\CashSession;
use App\Models\CommissionPayment;
use App\Models\Expense;
use App\Models\Income;
use App\Models\Outlet;
use App\Models\PurchasePayment;
use App\Models\Transaction;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Kas laci per outlet: satu sesi terbuka dalam satu waktu.
 *
 * Uang yang seharusnya ada di laci =
 *   modal awal
 * + penjualan tunai (uang tunai diterima - kembalian) yang dibayar selama sesi dan tidak di-void
 * - refund tunai transaksi lama yang di-void selama sesi
 * + kas masuk manual - kas keluar manual
 * - pengeluaran, pembelian & komisi kapster yang dibayar dari kas laci selama sesi
 * + pengeluaran dari sesi sebelumnya yang dihapus selama sesi, - pemasukan ke kas yang dihapus
 * + pembayaran supplier / komisi dari sesi sebelumnya yang dibatalkan selama sesi (uang kembali ke laci)
 */
class CashService
{
    public function __construct(private CurrentOutletService $currentOutlet) {}

    public function current(): ?CashSession
    {
        return CashSession::whereNull('closed_at')->latest('opened_at')->first();
    }

    /**
     * Kasir yang baru masuk harus mengisi modal awal dulu. Tidak diminta lagi kalau hari ini
     * dia sendiri sudah menutup kas (selesai shift).
     */
    public function mustBeOpenedBy(User $user): bool
    {
        return $this->currentOutlet->role() === OutletRole::Cashier
            && $this->currentOutlet->get()->setting('require_cash_session')
            && ! $this->current()
            && ! CashSession::where('closed_by', $user->id)
                ->where('closed_at', '>=', now(config('pos.timezone'))->startOfDay()->utc())
                ->exists();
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

    /**
     * Kas dibuka di perangkat tanpa koneksi, baru dikirim sekarang. Tidak pernah ditolak karena kas
     * sudah dibuka dari perangkat lain: sesi yang ada dipakai dan pembukaan ini dicatat di sana.
     *
     * @param  array{uuid: string, opened_at: string, cashier_id: int}  $offline
     */
    public function openOffline(int $openingCash, ?string $notes, array $offline, User $syncedBy): CashSession
    {
        return DB::transaction(function () use ($openingCash, $notes, $offline, $syncedBy) {
            $outlet = $this->currentOutlet->get();
            Outlet::whereKey($outlet->id)->lockForUpdate()->first();

            // Balasan server sempat hilang lalu dikirim ulang.
            if ($existing = CashSession::where('uuid', $offline['uuid'])->first()) {
                return $existing;
            }

            $cashier = $outlet->users()->whereKey($offline['cashier_id'])->first() ?? $syncedBy;
            $openedAt = Carbon::parse($offline['opened_at'])->utc()->min(now());

            if ($current = $this->current()) {
                $note = "{$cashier->name} juga membuka kas offline ".$openedAt->copy()->timezone(config('pos.timezone'))->locale('id')->translatedFormat('j F H.i')
                    .' (modal Rp '.number_format($openingCash, 0, ',', '.').', tidak ditambahkan)';

                if (! str_contains((string) $current->opening_notes, $note)) {
                    $current->forceFill(['opening_notes' => mb_substr(implode(' · ', array_filter([$current->opening_notes, $note])), 0, 500)])->save();
                }

                return $current;
            }

            // Sesi tidak boleh tumpang tindih dengan yang sudah ditutup.
            $lastClosed = CashSession::latest('closed_at')->first()?->closed_at;

            $session = new CashSession;
            $session->forceFill([
                'uuid' => $offline['uuid'],
                'opened_by' => $cashier->id,
                'opened_at' => $lastClosed ? $openedAt->max($lastClosed) : $openedAt,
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
     * Transaksi offline yang baru dikirim setelah sesi kasnya ditutup: uangnya sudah ikut terhitung
     * di laci saat tutup kas, jadi "seharusnya" dan selisih sesi itu diperbarui.
     * WAJIB dipanggil di dalam DB::transaction.
     *
     * @return string|null keterangan untuk owner, atau null jika tidak ada yang perlu diketahui
     */
    public function recordLateSale(Transaction $transaction): ?string
    {
        $cash = (int) $transaction->payments()->where('type', PaymentType::Cash->value)->sum('amount') - $transaction->change_amount;
        $during = CashSession::where('opened_at', '<=', $transaction->paid_at)
            ->where(fn ($query) => $query->whereNull('closed_at')->orWhere('closed_at', '>=', $transaction->paid_at))
            ->lockForUpdate()
            ->first();

        if (! $during) {
            return $this->currentOutlet->get()->setting('require_cash_session') && $cash > 0
                ? 'Tidak ada sesi kas saat transaksi terjadi, uang tunainya tidak masuk ke perhitungan kas mana pun.'
                : null;
        }

        // Sesi yang masih terbuka menghitung transaksi ini otomatis lewat summary().
        if ($during->isOpen() || ! $during->summary) {
            return null;
        }

        $summary = $during->summary;
        $summary['transactions'] = ($summary['transactions'] ?? 0) + 1;
        $summary['cash_sales'] = ($summary['cash_sales'] ?? 0) + $cash;
        $summary['expected'] = ($summary['expected'] ?? 0) + $cash;

        $during->forceFill([
            'summary' => $summary,
            'expected_cash' => $during->expected_cash + $cash,
            'difference' => $during->difference - $cash,
        ])->save();

        return $cash > 0
            ? 'Kas sesi '.$during->opened_at->timezone(config('pos.timezone'))->locale('id')->translatedFormat('j F Y H.i').' sudah ditutup saat transaksi dikirim. Tunai Rp '.number_format($cash, 0, ',', '.').' ditambahkan dan selisihnya diperbarui.'
            : null;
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
        $expenses = (int) Expense::where('paid_from', MoneySource::CashDrawer)->whereBetween('cash_at', [$from, $until])->sum('amount');
        // Pemasukan (modal / pendapatan lain) yang diterima ke akun kas.
        $incomes = (int) Income::where('received_to', MoneySource::CashDrawer)->whereBetween('cash_at', [$from, $until])->sum('amount');

        // Dicatat sebelum sesi ini lalu dihapus sekarang: uang pengeluaran kembali ke laci, uang pemasukan keluar lagi.
        $expenseRefunds = (int) Expense::onlyTrashed()->where('paid_from', MoneySource::CashDrawer)->whereBetween('deleted_at', [$from, $until])->where('cash_at', '<', $from)->sum('amount');
        $incomeRefunds = (int) Income::onlyTrashed()->where('received_to', MoneySource::CashDrawer)->whereBetween('deleted_at', [$from, $until])->where('cash_at', '<', $from)->sum('amount');

        // Pembayaran ke supplier dari kas laci (dicatat terpisah dari pembeliannya).
        $purchases = (int) PurchasePayment::where('paid_from', MoneySource::CashDrawer)->whereNull('voided_at')->whereBetween('created_at', [$from, $until])->sum('amount');

        // Dibayar sebelum sesi ini lalu dibatalkan sekarang: uangnya kembali ke laci.
        $purchaseRefunds = (int) PurchasePayment::where('paid_from', MoneySource::CashDrawer)->whereBetween('voided_at', [$from, $until])->where('created_at', '<', $from)->sum('amount');

        // Komisi kapster yang dibayar dari kas laci, dengan aturan batal yang sama.
        $commissions = (int) CommissionPayment::where('paid_from', MoneySource::CashDrawer)->whereNull('voided_at')->whereBetween('created_at', [$from, $until])->sum('amount');
        $commissionRefunds = (int) CommissionPayment::where('paid_from', MoneySource::CashDrawer)->whereBetween('voided_at', [$from, $until])->where('created_at', '<', $from)->sum('amount');

        $row = [
            'opening' => $session->opening_cash,
            'cash_sales' => $cashOf(clone $sales),
            'transactions' => $count,
            'refunds' => $cashOf(clone $refunds),
            'cash_in' => (int) $movements->where('type', 'in')->sum('amount'),
            'cash_out' => (int) $movements->where('type', 'out')->sum('amount'),
            'incomes' => $incomes,
            'income_refunds' => $incomeRefunds,
            'expenses' => $expenses,
            'expense_refunds' => $expenseRefunds,
            'purchases' => $purchases,
            'purchase_refunds' => $purchaseRefunds,
            'commissions' => $commissions,
            'commission_refunds' => $commissionRefunds,
        ];

        $row['expected'] = $row['opening'] + $row['cash_sales'] + $row['cash_in'] + $row['incomes'] + $row['expense_refunds'] + $row['purchase_refunds'] + $row['commission_refunds']
            - $row['refunds'] - $row['cash_out'] - $row['income_refunds'] - $row['expenses'] - $row['purchases'] - $row['commissions'];

        return $row;
    }
}
