<?php

namespace App\Services;

use App\Models\Barber;
use App\Models\CommissionPayment;
use App\Models\CommissionPaymentItem;
use App\Models\User;
use App\Support\FundSource;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Pembayaran komisi kapster.
 *
 * Belum dibayar per baris transaksi = komisi yang berlaku (0 bila transaksinya di-void) - yang sudah dibayar
 * (pembayaran batal tidak dihitung). Karena itu void setelah dibayar menjadi potongan, dan transaksi offline
 * yang terlambat masuk menjadi tambahan, tanpa pencatatan khusus.
 *
 * Laba rugi memotong komisi saat transaksi terjadi, jadi pembayaran di sini BUKAN pengeluaran.
 *
 * @phpstan-type Line array{item_id: int, transaction_id: int, net_total: int, percent: float, amount: int, kind: string, reason: ?string, date: string, number: string, name: string}
 * @phpstan-type Due array{barber_id: int, barber: string, services: int, period: int, correction: int, total: int, older: int, older_from: ?string, lines: list<Line>}
 */
class CommissionService
{
    public function __construct(private CurrentOutletService $currentOutlet) {}

    /**
     * Komisi belum dibayar per kapster untuk tanggal lokal [from, to].
     *
     * Di luar periode, yang ikut hanya koreksi: baris yang pernah dibayar tetapi nilainya berubah, atau yang
     * tanggalnya ada di periode yang sudah dibayar. Sisanya dilaporkan sebagai `older` (sebelum periode).
     *
     * @return Collection<int, Due>
     */
    public function due(string $from, string $to, ?int $barberId = null): Collection
    {
        $rows = $this->unpaidRows($barberId);
        $barberIds = $rows->pluck('barber_id')->unique()->values();
        $names = Barber::withTrashed()->whereIn('id', $barberIds)->pluck('name', 'id');
        $paidPeriods = CommissionPayment::whereNull('voided_at')->whereIn('barber_id', $barberIds)
            ->get(['barber_id', 'period_from', 'period_to'])->groupBy('barber_id');

        return $rows->groupBy('barber_id')->map(function (Collection $items, int $id) use ($from, $to, $names, $paidPeriods) {
            $due = [
                'barber_id' => $id, 'barber' => $names[$id] ?? $items->last()->barber_name,
                'services' => 0, 'period' => 0, 'correction' => 0, 'total' => 0, 'older' => 0, 'older_from' => null, 'lines' => [],
            ];

            foreach ($items as $row) {
                $date = Carbon::parse($row->paid_at, 'UTC')->timezone(config('pos.timezone'))->toDateString();
                $paid = (int) $row->paid;
                $amount = ($row->voided_at ? 0 : (int) $row->commission_amount) - $paid;
                $inPeriod = $date >= $from && $date <= $to;
                $late = ($paidPeriods[$id] ?? collect())
                    ->contains(fn (CommissionPayment $p) => $date >= $p->period_from->toDateString() && $date <= $p->period_to->toDateString());

                if (! $inPeriod && $paid === 0 && ! $late) {
                    if ($date < $from) {
                        $due['older'] += $amount;
                        $due['older_from'] = min($due['older_from'] ?? $date, $date);
                    }

                    continue;
                }

                $isCorrection = ! $inPeriod || $paid !== 0;
                $due[$isCorrection ? 'correction' : 'period'] += $amount;
                $due['services'] += $isCorrection ? 0 : (int) $row->quantity;
                $due['total'] += $amount;
                $due['lines'][] = [
                    'item_id' => (int) $row->id,
                    'transaction_id' => (int) $row->transaction_id,
                    'net_total' => (int) $row->net_total,
                    'percent' => (float) $row->barber_commission_percent,
                    'amount' => $amount,
                    'kind' => $isCorrection ? 'correction' : 'period',
                    'reason' => match (true) {
                        ! $isCorrection => null,
                        $amount < 0 => 'Di-void setelah komisinya dibayar',
                        $paid !== 0 => 'Pembayaran sebelumnya berubah',
                        default => 'Masuk setelah periodenya dibayar',
                    },
                    'date' => $date,
                    'number' => $row->number,
                    'name' => $row->name,
                ];
            }

            return $due;
        })->sortBy('barber', SORT_NATURAL | SORT_FLAG_CASE)->values();
    }

    /**
     * Bayar seluruh komisi kapster untuk periode itu. Jumlah dihitung ulang di server; `amount` dari layar
     * hanya untuk memastikan yang disetujui pengguna sama dengan yang dicatat.
     *
     * @param  array{from: string, to: string, amount: int, paid_on: string, bank_account_id: int, notes?: ?string}  $data
     *
     * @throws ValidationException
     */
    public function pay(Barber $barber, array $data, User $user): CommissionPayment
    {
        $source = FundSource::resolve($data);

        return DB::transaction(function () use ($barber, $data, $user, $source) {
            // Satu pembayaran per kapster dalam satu waktu.
            Barber::withTrashed()->whereKey($barber->id)->lockForUpdate()->firstOrFail();

            $due = $this->due($data['from'], $data['to'], $barber->id)->first();
            $total = $due['total'] ?? 0;

            if ($total <= 0) {
                throw ValidationException::withMessages(['amount' => 'Tidak ada komisi yang perlu dibayar untuk periode ini.']);
            }
            if ($total !== $data['amount']) {
                throw ValidationException::withMessages(['amount' => 'Komisi berubah menjadi Rp '.number_format($total, 0, ',', '.').'. Periksa lagi rinciannya.']);
            }

            $payment = new CommissionPayment;
            $payment->forceFill([
                'barber_id' => $barber->id,
                'barber_name' => $barber->name,
                'period_from' => $data['from'],
                'period_to' => $data['to'],
                'amount' => $total,
                'paid_on' => $data['paid_on'],
                ...$source,
                'notes' => $data['notes'] ?? null,
                'user_id' => $user->id,
            ])->save();

            foreach (array_chunk($due['lines'], 500) as $lines) {
                CommissionPaymentItem::insert(array_map(fn (array $line) => [
                    'commission_payment_id' => $payment->id,
                    'transaction_item_id' => $line['item_id'],
                    'amount' => $line['amount'],
                ], $lines));
            }

            return $payment;
        });
    }

    /** Batalkan pembayaran: komisinya kembali menjadi belum dibayar. Data tetap tersimpan dengan tanda batal. */
    public function void(CommissionPayment $payment, string $reason, User $user): CommissionPayment
    {
        return DB::transaction(function () use ($payment, $reason, $user) {
            Barber::withTrashed()->whereKey($payment->barber_id)->lockForUpdate()->firstOrFail();
            $locked = CommissionPayment::whereKey($payment->id)->lockForUpdate()->firstOrFail();
            if ($locked->isVoided()) {
                abort(409, 'Pembayaran ini sudah dibatalkan.');
            }

            $locked->forceFill(['voided_at' => now(), 'voided_by' => $user->id, 'void_reason' => $reason])->save();

            return $locked;
        });
    }

    /**
     * Baris transaksi outlet aktif yang komisinya belum sama dengan yang sudah dibayar.
     *
     * @return Collection<int, object>
     */
    private function unpaidRows(?int $barberId): Collection
    {
        $outletId = $this->currentOutlet->id();

        $paid = DB::table('commission_payment_items as ci')
            ->join('commission_payments as cp', 'cp.id', '=', 'ci.commission_payment_id')
            ->where('cp.outlet_id', $outletId)
            ->whereNull('cp.voided_at')
            ->when($barberId, fn ($q, int $id) => $q->where('cp.barber_id', $id))
            ->groupBy('ci.transaction_item_id')
            ->select('ci.transaction_item_id', DB::raw('SUM(ci.amount) as paid'));

        return DB::table('transaction_items as i')
            ->join('transactions as t', 't.id', '=', 'i.transaction_id')
            ->leftJoinSub($paid, 'p', 'p.transaction_item_id', '=', 'i.id')
            ->where('t.outlet_id', $outletId)
            ->whereNotNull('i.barber_id')
            ->when($barberId, fn ($q, int $id) => $q->where('i.barber_id', $id))
            ->whereRaw('(CASE WHEN t.voided_at IS NULL THEN i.commission_amount ELSE 0 END) <> COALESCE(p.paid, 0)')
            ->orderBy('t.paid_at')->orderBy('i.id')
            ->get(['i.id', 'i.barber_id', 'i.barber_name', 'i.name', 'i.quantity', 'i.commission_amount', 'i.transaction_id', 'i.net_total', 'i.barber_commission_percent', 't.number', 't.paid_at', 't.voided_at', DB::raw('COALESCE(p.paid, 0) as paid')]);
    }
}
