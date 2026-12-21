<?php

namespace App\Services;

use App\Enums\CommissionBase;
use App\Enums\DiscountScope;
use App\Enums\PaymentType;
use App\Enums\StockMovementType;
use App\Models\Barber;
use App\Models\CashSession;
use App\Models\Customer;
use App\Models\Discount;
use App\Models\Outlet;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Service;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Menyimpan transaksi POS.
 *
 * Frontend hanya mengirim ID (item, kapster, diskon master), jumlah dan nominal bayar.
 * Nama, harga, kapster, diskon dan metode bayar diambil ulang dari database outlet aktif lalu semua
 * total dihitung di sini, jadi harga tidak bisa dimanipulasi dari browser.
 */
class TransactionService
{
    public function __construct(private CurrentOutletService $currentOutlet, private StockService $stock) {}

    /**
     * @param  array<string, mixed>  $data  hasil StoreTransactionRequest::validated()
     * @return array{0: Transaction, 1: bool} [transaksi, true jika baru dibuat]
     *
     * @throws ValidationException
     */
    public function create(array $data, User $cashier): array
    {
        // Tombol bayar ditekan dua kali / request terkirim ulang: kembalikan transaksi yang sama.
        if ($existing = Transaction::where('uuid', $data['uuid'])->first()) {
            return [$existing, false];
        }

        $outlet = $this->currentOutlet->get();

        if ($outlet->setting('require_cash_session') && ! CashSession::whereNull('closed_at')->exists()) {
            throw ValidationException::withMessages(['cash_session' => 'Kas belum dibuka. Buka kas dulu di menu Kas sebelum menerima pembayaran.']);
        }

        $discounts = $this->discounts($data);
        $lines = $this->lines($data['items'], $discounts);
        $subtotal = $lines->sum('subtotal');
        $itemDiscount = $lines->sum('discount_amount');
        $afterItems = $subtotal - $itemDiscount;

        $discount = $this->discountFor($discounts, $data['discount_id'] ?? null, DiscountScope::Transaction, 'discount_id');
        $discountAmount = $discount?->apply($afterItems) ?? 0;
        $total = $afterItems - $discountAmount;
        $lines = $this->allocate($lines, $discountAmount, CommissionBase::tryFrom((string) $outlet->setting('commission_base')) ?? CommissionBase::Net);

        $payments = $this->payments($data['payments'] ?? [], $total);
        $paid = $payments->sum('amount');
        $customer = isset($data['customer_id']) ? Customer::find($data['customer_id']) : null;

        $transaction = DB::transaction(function () use ($data, $cashier, $lines, $subtotal, $itemDiscount, $discount, $discountAmount, $total, $payments, $paid, $customer, $outlet) {
            // Kunci produk yang dijual: stok & HPP dibaca ulang di dalam transaksi DB.
            $products = $this->stock->lock($lines->where('item_type', 'product')->pluck('item_id')->unique()->values()->all());
            $lines = $lines->map(fn (array $line) => $line['item_type'] === 'product'
                ? [...$line, 'cost' => $products->get($line['item_id'])->cost]
                : $line);

            $transaction = new Transaction;
            $transaction->forceFill([
                'uuid' => $data['uuid'],
                'number' => $this->nextNumber($outlet),
                'user_id' => $cashier->id,
                'customer_id' => $customer?->id,
                'customer_name' => $customer?->name,
                'subtotal' => $subtotal,
                'item_discount' => $itemDiscount,
                'discount_id' => $discount?->id,
                'discount_name' => $discount?->name,
                'discount_type' => $discount?->type,
                'discount_value' => $discount?->value ?? 0,
                'discount_amount' => $discountAmount,
                'total' => $total,
                'paid_amount' => $paid,
                'change_amount' => $paid - $total,
                'notes' => $data['notes'] ?? null,
                'paid_at' => now(),
            ])->save();

            // Data sudah dihitung & disaring di atas (tidak ada input mentah), jadi forceCreate aman.
            $lines->each(fn (array $line) => $transaction->items()->forceCreate($line));
            $payments->each(fn (array $payment) => $transaction->payments()->forceCreate($payment));

            // Stok berkurang per baris produk (produk yang sama di 2 baris dihitung 2 kali).
            $lines->each(function (array $line, int $i) use ($products, $transaction, $outlet) {
                if ($line['item_type'] !== 'product') {
                    return;
                }
                $this->stock->move(
                    $products->get($line['item_id']),
                    -$line['quantity'],
                    StockMovementType::Sale,
                    $transaction,
                    $transaction->number,
                    allowNegative: (bool) $outlet->setting('allow_negative_stock'),
                    errorKey: "items.{$i}.quantity",
                );
            });

            return $transaction;
        });

        return [$transaction, true];
    }

    /**
     * Bagi diskon transaksi ke setiap baris secara proporsional (sisa pembulatan ke baris terakhir),
     * lalu hitung komisi kapster per baris layanan.
     *
     * net_total = uang yang benar-benar diterima untuk baris itu (dipakai laporan omzet per item/kapster).
     *
     * @param  Collection<int, array<string, mixed>>  $lines
     * @return Collection<int, array<string, mixed>>
     */
    private function allocate(Collection $lines, int $discountAmount, CommissionBase $base): Collection
    {
        $sum = $lines->sum('total');
        $allocated = 0;
        $last = $lines->count() - 1;

        return $lines->values()->map(function (array $line, int $i) use ($sum, $discountAmount, &$allocated, $last, $base) {
            $share = $i === $last ? $discountAmount - $allocated : ($sum > 0 ? intdiv($line['total'] * $discountAmount, $sum) : 0);
            $allocated += $share;
            $net = max(0, $line['total'] - $share);
            $commissionBase = $base === CommissionBase::Gross ? $line['subtotal'] : $net;

            return [
                ...$line,
                'net_total' => $net,
                'commission_amount' => $line['barber_id'] && $line['barber_commission_percent']
                    ? (int) round($commissionBase * $line['barber_commission_percent'] / 100)
                    : 0,
                'cost' => 0,
            ];
        });
    }

    /**
     * Nomor struk per outlet per hari: KRA001-20261221-0001.
     * Baris outlet dikunci agar dua kasir yang bayar bersamaan tidak dapat nomor sama.
     */
    private function nextNumber(Outlet $outlet): string
    {
        Outlet::whereKey($outlet->id)->lockForUpdate()->first();

        $prefix = $outlet->code.'-'.now(config('pos.timezone'))->format('Ymd').'-';
        $last = Transaction::where('number', 'like', $prefix.'%')->orderByDesc('id')->value('number');
        $sequence = $last ? ((int) substr($last, strlen($prefix))) + 1 : 1;

        return $prefix.str_pad((string) $sequence, 4, '0', STR_PAD_LEFT);
    }

    /**
     * @param  list<array<string, mixed>>  $items
     * @param  Collection<int, Discount>  $discounts
     * @return Collection<int, array<string, mixed>>
     */
    private function lines(array $items, Collection $discounts): Collection
    {
        $ids = fn (string $type, string $key = 'id') => collect($items)->where('type', $type)->pluck($key)->filter()->unique()->all();

        // Global scope outlet aktif: ID milik outlet lain otomatis tidak ditemukan.
        $catalog = [
            'service' => Service::where('is_active', true)->findMany($ids('service'))->keyBy('id'),
            'product' => Product::where('is_active', true)->findMany($ids('product'))->keyBy('id'),
        ];
        $barbers = Barber::where('is_active', true)->findMany($ids('service', 'barber_id'))->keyBy('id');

        $errors = [];
        $lines = collect($items)->map(function (array $item, int $i) use ($catalog, $barbers, $discounts, &$errors) {
            $model = $catalog[$item['type']]->get($item['id']);

            if (! $model) {
                $errors["items.{$i}.id"] = ($item['type'] === 'service' ? 'Layanan' : 'Produk').' tidak tersedia lagi (dihapus atau dinonaktifkan). Hapus dari keranjang.';

                return null;
            }

            $barber = null;
            if (! empty($item['barber_id'])) {
                if ($item['type'] !== 'service') {
                    $errors["items.{$i}.barber_id"] = "Kapster hanya bisa dipilih untuk layanan ({$model->name}).";
                } elseif (! $barber = $barbers->get($item['barber_id'])) {
                    $errors["items.{$i}.barber_id"] = "Kapster untuk {$model->name} tidak tersedia lagi. Pilih kapster lain.";
                }
            }

            $subtotal = $model->price * $item['quantity'];
            $discount = $this->discountFor($discounts, $item['discount_id'] ?? null, DiscountScope::Item, "items.{$i}.discount_id", $model->name, $errors);
            $discountAmount = $discount?->apply($subtotal) ?? 0;

            return [
                'item_type' => $item['type'],
                'item_id' => $model->id,
                'name' => $model->name,
                'price' => $model->price,
                'quantity' => $item['quantity'],
                'subtotal' => $subtotal,
                'discount_id' => $discount?->id,
                'discount_name' => $discount?->name,
                'discount_type' => $discount?->type,
                'discount_value' => $discount?->value ?? 0,
                'discount_amount' => $discountAmount,
                'total' => $subtotal - $discountAmount,
                'barber_id' => $barber?->id,
                'barber_name' => $barber?->name,
                'barber_commission_percent' => $barber?->commission_percent,
            ];
        });

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }

        return $lines;
    }

    /**
     * Diskon master yang dipakai keranjang ini (aktif, milik outlet aktif lewat global scope).
     *
     * @param  array<string, mixed>  $data
     * @return Collection<int, Discount>
     */
    private function discounts(array $data): Collection
    {
        $ids = collect($data['items'])->pluck('discount_id')->push($data['discount_id'] ?? null)->filter()->unique()->all();

        return $ids ? Discount::where('is_active', true)->findMany($ids)->keyBy('id') : collect();
    }

    /**
     * Ambil diskon master untuk item / transaksi. Diskon yang sudah tidak aktif,
     * milik outlet lain, atau jenisnya tidak cocok ditolak.
     *
     * @param  Collection<int, Discount>  $discounts
     * @param  array<string, string>|null  $errors  diisi (bukan dilempar) jika diberikan
     */
    private function discountFor(Collection $discounts, mixed $id, DiscountScope $scope, string $key, ?string $name = null, ?array &$errors = null): ?Discount
    {
        if (empty($id)) {
            return null;
        }

        $discount = $discounts->get($id);
        $target = $name ? " untuk {$name}" : '';
        $message = match (true) {
            ! $discount => "Diskon{$target} tidak tersedia lagi (dihapus atau dinonaktifkan). Pilih diskon lain.",
            $discount->scope !== $scope => "Diskon {$discount->name} hanya untuk ".strtolower($discount->scope->label()).'.',
            default => null,
        };

        if ($message) {
            $errors === null ? throw ValidationException::withMessages([$key => $message]) : $errors[$key] = $message;

            return null;
        }

        return $discount;
    }

    /**
     * @param  list<array<string, mixed>>  $payments
     * @return Collection<int, array<string, mixed>>
     */
    private function payments(array $payments, int $total): Collection
    {
        if ($total > 0 && $payments === []) {
            throw ValidationException::withMessages(['payments' => 'Pilih metode bayar.']);
        }

        $methods = PaymentMethod::with('bankAccount')->where('is_active', true)
            ->findMany(array_column($payments, 'payment_method_id'))->keyBy('id');

        $rows = collect($payments)->map(function (array $payment, int $i) use ($methods) {
            $method = $methods->get($payment['payment_method_id'])
                ?? throw ValidationException::withMessages(["payments.{$i}.payment_method_id" => 'Metode bayar tidak tersedia lagi. Pilih metode lain.']);

            return [
                'payment_method_id' => $method->id,
                'method_name' => $method->name,
                'type' => $method->type,
                'bank_account' => $method->bankAccount?->label(),
                'amount' => $payment['amount'],
                'reference' => $method->type === PaymentType::Cash ? null : ($payment['reference'] ?? null),
            ];
        });

        $rupiah = fn (int $n) => 'Rp '.number_format($n, 0, ',', '.');
        $paid = $rows->sum('amount');
        $nonCash = $rows->where('type', '!=', PaymentType::Cash)->sum('amount');

        // Kembalian hanya dari uang tunai: QRIS/transfer tidak boleh melebihi total.
        if ($nonCash > $total) {
            throw ValidationException::withMessages(['payments' => 'Pembayaran non-tunai melebihi total ('.$rupiah($total).'). Kembalian hanya bisa dari tunai.']);
        }

        if ($paid < $total) {
            throw ValidationException::withMessages(['payments' => 'Pembayaran kurang '.$rupiah($total - $paid).'.']);
        }

        if ($total === 0 && $paid > 0) {
            throw ValidationException::withMessages(['payments' => 'Total Rp 0, tidak perlu pembayaran.']);
        }

        return $rows;
    }
}
