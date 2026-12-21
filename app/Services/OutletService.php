<?php

namespace App\Services;

use App\Enums\OutletRole;
use App\Models\Outlet;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OutletService
{
    public function __construct(private readonly CurrentOutletService $currentOutlet) {}

    /**
     * Buat outlet baru dan jadikan $owner sebagai owner-nya (atomic).
     *
     * @param  array<string, mixed>  $data
     */
    public function createForOwner(User $owner, array $data): Outlet
    {
        return DB::transaction(function () use ($owner, $data) {
            $outlet = Outlet::create($data);

            $outlet->users()->attach($owner->getKey(), [
                'role' => OutletRole::Owner->value,
                'is_active' => true,
            ]);

            // Setiap outlet punya akun "Kas" (tunai laci) di master Kas & Bank.
            // Lewat query builder: outlet baru belum menjadi outlet aktif (global scope BelongsToOutlet).
            DB::table('bank_accounts')->insert([
                'outlet_id' => $outlet->id, 'type' => 'cash', 'bank_name' => 'Kas',
                'for_sales' => true, 'for_purchases' => true, 'is_active' => true, 'created_at' => now(), 'updated_at' => now(),
            ]);

            $this->currentOutlet->refresh();

            return $outlet;
        });
    }

    /**
     * Flow register: buat outlet pertama, assign owner, set sebagai outlet aktif.
     *
     * @param  array<string, mixed>  $data
     */
    public function createFirstOutlet(User $owner, array $data): Outlet
    {
        return DB::transaction(function () use ($owner, $data) {
            $outlet = $this->createForOwner($owner, $data);

            $this->currentOutlet->switchTo($outlet);

            return $outlet;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Outlet $outlet, array $data): Outlet
    {
        if (array_key_exists('is_active', $data) && ! $data['is_active']) {
            $this->ensureCanDeactivate($outlet);
        }

        $outlet->update($data);
        $this->currentOutlet->refresh();

        return $outlet;
    }

    public function toggleActive(Outlet $outlet): Outlet
    {
        return $this->update($outlet, ['is_active' => ! $outlet->is_active]);
    }

    private function ensureCanDeactivate(Outlet $outlet): void
    {
        if ($this->currentOutlet->id() === $outlet->getKey()) {
            throw ValidationException::withMessages([
                'is_active' => 'Outlet yang sedang aktif tidak bisa dinonaktifkan. Pindah ke outlet lain terlebih dahulu.',
            ]);
        }
    }
}
