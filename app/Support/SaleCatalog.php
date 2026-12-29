<?php

namespace App\Support;

use App\Enums\CommissionBase;
use App\Models\Barber;
use App\Models\Discount;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Service;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * Sumber harga, diskon, kapster dan metode bayar untuk menghitung satu transaksi:
 * data master saat ini (online), atau salinan katalog saat transaksi terjadi (offline).
 */
class SaleCatalog
{
    private const KEYS = [
        Service::class => 'services',
        Product::class => 'products',
        Barber::class => 'barbers',
        Discount::class => 'discounts',
        PaymentMethod::class => 'payment_methods',
    ];

    /** @param  array<string, list<array<string, mixed>>>|null  $payload  null = data master saat ini */
    public function __construct(public readonly CommissionBase $commissionBase, private readonly ?array $payload = null) {}

    /**
     * Data aktif berdasarkan ID, dengan ID sebagai kunci. ID yang tidak dikenal tidak ikut.
     *
     * @template T of Model
     *
     * @param  class-string<T>  $model
     * @param  array<int, int>  $ids
     * @return Collection<int, T>
     */
    public function find(string $model, array $ids): Collection
    {
        if ($this->payload === null) {
            // Global scope outlet aktif: ID milik outlet lain otomatis tidak ditemukan.
            return $model::query()
                ->when($model === PaymentMethod::class, fn ($query) => $query->with('bankAccount'))
                ->where('is_active', true)
                ->findMany($ids)
                ->keyBy('id');
        }

        return collect($this->payload[self::KEYS[$model]] ?? [])
            ->whereIn('id', $ids)
            ->map(fn (array $row) => (new $model)->forceFill($row))
            ->keyBy('id');
    }

    /** Label rekening tujuan metode bayar, mis. "BCA 1234567890 a.n. ...". */
    public function bankLabel(PaymentMethod $method): ?string
    {
        return $this->payload === null
            ? $method->bankAccount?->label()
            : ($method->getAttributes()['bank_label'] ?? null);
    }
}
