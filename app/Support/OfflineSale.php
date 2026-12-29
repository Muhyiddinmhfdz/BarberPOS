<?php

namespace App\Support;

use App\Models\User;
use Carbon\CarbonInterface;

/** Keterangan transaksi yang sudah terjadi di perangkat kasir saat offline (lihat OfflineSaleService). */
class OfflineSale
{
    /** @param  list<string>  $notes  hal yang perlu diketahui owner setelah sync */
    public function __construct(
        public readonly string $number,
        public readonly CarbonInterface $soldAt,
        public readonly SaleCatalog $catalog,
        public readonly User $cashier,
        public readonly User $syncedBy,
        public array $notes = [],
    ) {}

    public function note(string $message): void
    {
        $this->notes[] = $message;
    }
}
