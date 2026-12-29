<?php

namespace App\Services;

use App\Enums\CommissionBase;
use App\Models\Barber;
use App\Models\CatalogSnapshot;
use App\Models\Discount;
use App\Models\Outlet;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Service;
use App\Support\SaleCatalog;
use Illuminate\Support\Collection;

/**
 * Versi katalog untuk mode offline. Setiap isi katalog yang berbeda disimpan sekali;
 * perangkat kasir hanya memegang nomor versinya.
 */
class SaleCatalogService
{
    /** Katalog dari data master saat ini. */
    public function live(Outlet $outlet): SaleCatalog
    {
        return new SaleCatalog($this->commissionBase($outlet->setting('commission_base')));
    }

    public function fromSnapshot(CatalogSnapshot $snapshot): SaleCatalog
    {
        return new SaleCatalog($this->commissionBase($snapshot->payload['commission_base'] ?? null), $snapshot->payload);
    }

    /**
     * Simpan katalog yang akan dikirim ke perangkat dan kembalikan versinya.
     * Stok tidak ikut (berubah setiap transaksi dan selalu dibaca dari database).
     *
     * @param  Collection<int, Service>  $services
     * @param  Collection<int, Product>  $products
     * @param  Collection<int, Barber>  $barbers
     * @param  Collection<int, PaymentMethod>  $paymentMethods
     * @param  Collection<int, Discount>  $discounts
     */
    public function publish(Outlet $outlet, Collection $services, Collection $products, Collection $barbers, Collection $paymentMethods, Collection $discounts): string
    {
        $payload = [
            'commission_base' => $outlet->setting('commission_base'),
            'services' => $services->sortBy('id')->map(fn (Service $s) => ['id' => $s->id, 'name' => $s->name, 'price' => $s->price])->values()->all(),
            'products' => $products->sortBy('id')->map(fn (Product $p) => ['id' => $p->id, 'name' => $p->name, 'price' => $p->price])->values()->all(),
            'barbers' => $barbers->sortBy('id')->map(fn (Barber $b) => ['id' => $b->id, 'name' => $b->name, 'commission_percent' => $b->commission_percent])->values()->all(),
            'payment_methods' => $paymentMethods->sortBy('id')->map(fn (PaymentMethod $m) => [
                'id' => $m->id,
                'name' => $m->name,
                'type' => $m->type->value,
                'bank_label' => $m->bankAccount?->label(),
            ])->values()->all(),
            'discounts' => $discounts->sortBy('id')->map(fn (Discount $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'type' => $d->type->value,
                'value' => (string) $d->value,
                'scope' => $d->scope->value,
            ])->values()->all(),
        ];
        $version = hash('sha256', json_encode($payload, JSON_THROW_ON_ERROR));

        CatalogSnapshot::firstOrCreate(['version' => $version], ['payload' => $payload]);

        return $version;
    }

    private function commissionBase(mixed $value): CommissionBase
    {
        return CommissionBase::tryFrom((string) $value) ?? CommissionBase::Net;
    }
}
