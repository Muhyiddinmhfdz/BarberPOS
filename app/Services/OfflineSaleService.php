<?php

namespace App\Services;

use App\Models\CatalogSnapshot;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\Service;
use App\Models\Transaction;
use App\Models\User;
use App\Support\OfflineSale;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/**
 * Transaksi offline sudah terjadi (uang diterima, struk dicetak), jadi perubahan stok, harga,
 * kas atau akses kasir setelahnya TIDAK menolak transaksi; selisihnya dicatat di sync_notes.
 */
class OfflineSaleService
{
    public function __construct(private SaleCatalogService $catalogs) {}

    /**
     * @param  array{number: string, sold_at: string, catalog_version: string, cashier_id: int}  $data
     *
     * @throws ValidationException jika versi katalog tidak pernah dikirim ke outlet ini
     */
    public function resolve(array $data, Outlet $outlet, User $syncedBy): OfflineSale
    {
        $snapshot = CatalogSnapshot::where('version', $data['catalog_version'])->first()
            ?? throw ValidationException::withMessages(['offline.catalog_version' => 'Katalog transaksi offline ini tidak dikenal. Hubungi owner.']);

        // Kasir yang melayani boleh berbeda dari yang login saat sync (ganti shift), asal terdaftar di outlet ini.
        $cashier = $outlet->users()->whereKey($data['cashier_id'])->first();
        $soldAt = Carbon::parse($data['sold_at'])->utc();
        $notes = [];

        if (! $cashier) {
            $notes[] = "Kasir yang melayani sudah tidak terdaftar di outlet ini, dicatat atas nama {$syncedBy->name}.";
        }

        // Jam perangkat bisa salah: tidak boleh di masa depan, atau sebelum katalognya ada.
        if ($soldAt->isFuture() || $soldAt->lt($snapshot->created_at)) {
            if (abs($soldAt->diffInSeconds($soldAt->isFuture() ? now() : $snapshot->created_at)) > 120) {
                $notes[] = 'Jam perangkat kasir tidak tepat, waktu transaksi disesuaikan.';
            }
            $soldAt = $soldAt->isFuture() ? now() : $snapshot->created_at->copy();
        }

        return new OfflineSale($data['number'], $soldAt, $this->catalogs->fromSnapshot($snapshot), $cashier ?? $syncedBy, $syncedBy, $notes);
    }

    /**
     * Catat item yang harganya sudah berubah atau sudah tidak dijual saat transaksi dikirim.
     *
     * @param  iterable<array<string, mixed>>  $lines
     */
    public function noteCatalogChanges(OfflineSale $sale, iterable $lines): void
    {
        $lines = collect($lines)->unique(fn (array $line) => $line['item_type'].$line['item_id']);
        $current = [
            'service' => Service::withTrashed()->findMany($lines->where('item_type', 'service')->pluck('item_id'))->keyBy('id'),
            'product' => Product::withTrashed()->findMany($lines->where('item_type', 'product')->pluck('item_id'))->keyBy('id'),
        ];

        foreach ($lines as $line) {
            $item = $current[$line['item_type']]->get($line['item_id']);

            if (! $item || $item->trashed() || ! $item->is_active) {
                $sale->note("{$line['name']} sudah tidak dijual saat transaksi dikirim.");
            } elseif ($item->price !== $line['price']) {
                $sale->note("Harga {$line['name']} saat dijual ".$this->rupiah($line['price']).', sekarang '.$this->rupiah($item->price).'.');
            }
        }
    }

    /**
     * Balasan server sempat hilang sehingga perangkat mencetak struk offline untuk transaksi
     * yang sebenarnya sudah tersimpan: simpan nomor struk itu agar tetap bisa dicari.
     *
     * @param  array{number: string}  $data
     */
    public function attachPrintedNumber(Transaction $transaction, array $data, User $syncedBy): void
    {
        if ($transaction->offline_number !== null) {
            return;
        }

        $transaction->forceFill([
            'offline_number' => $data['number'],
            'synced_at' => now(),
            'synced_by' => $syncedBy->id,
            'sync_notes' => ["Struk pelanggan memakai nomor {$data['number']} karena koneksi putus saat pembayaran."],
        ])->save();
    }

    private function rupiah(int $amount): string
    {
        return 'Rp '.number_format($amount, 0, ',', '.');
    }
}
