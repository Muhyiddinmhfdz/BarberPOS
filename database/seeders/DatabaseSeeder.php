<?php

namespace Database\Seeders;

use App\Enums\OutletRole;
use App\Models\Outlet;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Data awal untuk testing. Aman dijalankan berulang (idempotent).
     * Login pakai username (owner, admin, kasir.kemuning, kasir.solo), password "password123" (di-hash otomatis oleh cast 'hashed').
     */
    public function run(): void
    {
        $owner = $this->user('Owner Barber', 'owner', 'owner@barberpos.local');
        $admin = $this->user('Admin A', 'admin', 'admin@barberpos.local');
        $cashierKemuning = $this->user('Cashier A', 'kasir.kemuning', 'kasir.kemuning@barberpos.local');
        $cashierSolo = $this->user('Cashier B', 'kasir.solo', 'kasir.solo@barberpos.local');

        $kemuning = $this->outlet('Barber Kemuning', 'KMN001', 'Jl. Kemuning No. 1, Kemuning');
        $solo = $this->outlet('Barber Solo', 'SLO001', 'Jl. Slamet Riyadi No. 10, Solo');

        $this->assign($owner, $kemuning, OutletRole::Owner);
        $this->assign($owner, $solo, OutletRole::Owner);
        $this->assign($admin, $kemuning, OutletRole::Admin);
        $this->assign($admin, $solo, OutletRole::Admin);
        $this->assign($cashierKemuning, $kemuning, OutletRole::Cashier);
        $this->assign($cashierSolo, $solo, OutletRole::Cashier);

        // Akun utama: owner di SEMUA outlet (username: superadmin, password: 123123123).
        $superadmin = $this->user('Super Admin', 'superadmin', 'superadmin@barberpos.local', '123123123');
        Outlet::all()->each(fn (Outlet $outlet) => $this->assign($superadmin, $outlet, OutletRole::Owner));
    }

    private function user(string $name, string $username, string $email, string $password = 'password123'): User
    {
        $user = User::firstOrNew(['username' => $username]);
        $user->forceFill([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'email_verified_at' => now(),
        ])->save();

        return $user;
    }

    private function outlet(string $name, string $code, string $address): Outlet
    {
        $outlet = Outlet::withTrashed()->updateOrCreate(
            ['code' => $code],
            ['name' => $name, 'address' => $address, 'phone' => '0271-000000', 'is_active' => true],
        );

        if ($outlet->trashed()) {
            $outlet->restore();
        }

        return $outlet;
    }

    private function assign(User $user, Outlet $outlet, OutletRole $role): void
    {
        $user->outlets()->syncWithoutDetaching([
            $outlet->id => ['role' => $role->value, 'is_active' => true],
        ]);
    }
}
