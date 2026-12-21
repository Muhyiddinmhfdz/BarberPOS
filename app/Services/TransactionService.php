<?php

namespace App\Services;

use App\Enums\DiscountType;
use App\Enums\PaymentType;
use App\Models\Barber;
use App\Models\Customer;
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
 * Frontend hanya mengirim ID, jumlah, diskon dan nominal bayar. Nama, harga,
 * kapster dan metode bayar diambil ulang dari database outlet aktif lalu semua
 * total dihitung di sini, jadi harga tidak bisa dimanipulasi dari browser.
 */
class TransactionService
{
    public function __construct(private CurrentOutletService $currentOutlet) {}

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

        $lines = $this->lines($data['items']);
        $subtotal = $lines->sum('subtotal');
        $itemDiscount = $lines->sum('discount_amount');
        $afterItems = $subtotal - $itemDiscount;

        [$discountType, $discountValue, $discountAmount] = $this->discount($data, $afterItems, 'discount_value');
        $total = $afterItems - $discountAmount;

        $payments = $this->payments($data['payments'] ?? [], $total);
        $paid = $payments->sum('amount');
        $customer = isset($data['customer_id']) ? Customer::find($data['customer_id']) : null;

        $transaction = DB::transaction(function () use ($data, $cashier, $lines, $subtotal, $itemDiscount, $discountType, $discountValue, $discountAmount, $total, $payments, $paid, $customer) {
            $transaction = new Transaction;
            $transaction->forceFill([
                'uuid' => $data['uuid'],
                'number' => $this->nextNumber($this->currentOutlet->get()),
                'user_id' => $cashier->id,
                'customer_id' => $customer?->id,
                'customer_name' => $customer?->name,
                'subtotal' => $subtotal,
                'item_discount' => $itemDiscount,
                'discount_type' => $discountType,
                'discount_value' => $discountValue,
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

            return $transaction;
        });

        return [$transaction, true];
    }

    /**
     * Nomor struk per outlet per hari: KMN001-20261221-0001.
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
     * @return Collection<int, array<string, mixed>>
     */
    private function lines(array $items): Collection
    {
        $ids = fn (string $type, string $key = 'id') => collect($items)->where('type', $type)->pluck($key)->filter()->unique()->all();

        // Global scope outlet aktif: ID milik outlet lain otomatis tidak ditemukan.
        $catalog = [
            'service' => Service::where('is_active', true)->findMany($ids('service'))->keyBy('id'),
            'product' => Product::where('is_active', true)->findMany($ids('product'))->keyBy('id'),
        ];
        $barbers = Barber::where('is_active', true)->findMany($ids('service', 'barber_id'))->keyBy('id');

        $errors = [];
        $lines = collect($items)->map(function (array $item, int $i) use ($catalog, $barbers, &$errors) {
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
            [$discountType, $discountValue, $discountAmount] = $this->discount($item, $subtotal, "items.{$i}.discount_value", $model->name, $errors);

            return [
                'item_type' => $item['type'],
                'item_id' => $model->id,
                'name' => $model->name,
                'price' => $model->price,
                'quantity' => $item['quantity'],
                'subtotal' => $subtotal,
                'discount_type' => $discountType,
                'discount_value' => $discountValue,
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
     * Hitung diskon (item atau transaksi). Persen maks. 100, nominal maks. sebesar harga.
     *
     * @param  array<string, mixed>  $data
     * @param  array<string, string>|null  $errors  diisi (bukan dilempar) jika diberikan
     * @return array{0: DiscountType|null, 1: float, 2: int}
     */
    private function discount(array $data, int $base, string $key, ?string $name = null, ?array &$errors = null): array
    {
        $type = DiscountType::tryFrom((string) ($data['discount_type'] ?? ''));
        $value = (float) ($data['discount_value'] ?? 0);

        if (! $type || $value <= 0) {
            return [null, 0, 0];
        }

        $target = $name ? "untuk {$name} " : '';
        $message = match (true) {
            $type === DiscountType::Percent && $value > 100 => "Diskon {$target}maksimal 100%.",
            $type === DiscountType::Amount && $value > $base => "Diskon {$target}melebihi harga (maks. Rp ".number_format($base, 0, ',', '.').').',
            default => null,
        };

        if ($message) {
            $errors === null ? throw ValidationException::withMessages([$key => $message]) : $errors[$key] = $message;

            return [null, 0, 0];
        }

        return [$type, $value, $type->apply($base, $value)];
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
