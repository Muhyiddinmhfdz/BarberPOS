<?php

namespace Database\Seeders;

use App\Enums\DiscountScope;
use App\Enums\DiscountType;
use App\Enums\OutletRole;
use App\Enums\PaymentType;
use App\Models\BankAccount;
use App\Models\Barber;
use App\Models\Customer;
use App\Models\Discount;
use App\Models\ExpenseCategory;
use App\Models\Outlet;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Service;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Data awal untuk testing. Aman dijalankan berulang (idempotent).
     * Login pakai username (owner, admin, kasir.karanganyar, kasir.solo), password "password123" (di-hash otomatis oleh cast 'hashed').
     */
    public function run(): void
    {
        $owner = $this->user('Owner Barber', 'owner', 'owner@barberpos.local');
        $admin = $this->user('Admin A', 'admin', 'admin@barberpos.local');
        $cashierKaranganyar = $this->user('Cashier A', 'kasir.karanganyar', 'kasir.karanganyar@barberpos.local');
        $cashierSolo = $this->user('Cashier B', 'kasir.solo', 'kasir.solo@barberpos.local');

        $karanganyar = $this->outlet('Barber Karanganyar', 'KRA001', 'Jl. Lawu No. 1, Karanganyar');
        $solo = $this->outlet('Barber Solo', 'SLO001', 'Jl. Slamet Riyadi No. 10, Solo');

        $this->assign($owner, $karanganyar, OutletRole::Owner);
        $this->assign($owner, $solo, OutletRole::Owner);
        $this->assign($admin, $karanganyar, OutletRole::Admin);
        $this->assign($admin, $solo, OutletRole::Admin);
        $this->assign($cashierKaranganyar, $karanganyar, OutletRole::Cashier);
        $this->assign($cashierSolo, $solo, OutletRole::Cashier);

        // Akun utama: owner di SEMUA outlet (username: superadmin, password: 123123123).
        $superadmin = $this->user('Super Admin', 'superadmin', 'superadmin@barberpos.local', '123123123');
        Outlet::all()->each(fn (Outlet $outlet) => $this->assign($superadmin, $outlet, OutletRole::Owner));

        // Contoh data master per outlet (harga Solo sedikit beda supaya terlihat terpisah).
        foreach ([[$karanganyar, 0], [$solo, 5000]] as [$outlet, $extra]) {
            $this->masterData($outlet, $extra);
        }
    }

    private function masterData(Outlet $outlet, int $extra): void
    {
        foreach ([
            // 5 jenis potong rambut
            ['Potong Rambut', 35000, 30, 'Potong reguler + keramas + styling'],
            ['Potong Anak', 25000, 20, 'Usia di bawah 12 tahun'],
            ['Skin Fade', 45000, 40, 'Gradasi tipis sampai kulit + keramas + styling'],
            ['Undercut', 40000, 35, 'Samping & belakang pendek, atas panjang + styling'],
            ['Pompadour', 50000, 45, 'Potong + blow dry + styling pomade'],
            // layanan lain
            ['Cukur Jenggot', 15000, 15, null],
            ['Hair Coloring', 120000, 90, 'Termasuk cat rambut'],
            ['Creambath', 50000, 45, null],
        ] as [$name, $price, $duration, $description]) {
            $this->seedFor($outlet, Service::class, ['name' => $name], [
                'price' => $price + $extra, 'duration_minutes' => $duration, 'description' => $description, 'is_active' => true,
            ]);
        }

        foreach ([['Pomade Waterbased', 85000], ['Hair Powder', 65000], ['Shampoo Pria 200ml', 45000], ['Hair Tonic', 55000]] as [$name, $price]) {
            $this->seedFor($outlet, Product::class, ['name' => $name], ['price' => $price + $extra, 'is_active' => true]);
        }

        $prefix = $outlet->code === 'KRA001' ? ['Andi', 'Bagus', 'Candra'] : ['Dimas', 'Eko', 'Fajar'];
        foreach ($prefix as $i => $name) {
            $this->seedFor($outlet, Barber::class, ['name' => $name], [
                'phone' => '0812000'.$outlet->id.str_pad((string) $i, 4, '0', STR_PAD_LEFT), 'commission_percent' => 40, 'is_active' => true,
            ]);
        }

        // Rekening & metode bayar: Tunai, QRIS dan Transfer (terhubung ke rekening outlet).
        $holder = $outlet->name;
        $this->seedFor($outlet, BankAccount::class, ['type' => 'cash', 'bank_name' => 'Kas'], ['for_sales' => true, 'for_purchases' => true, 'is_active' => true]);
        $this->seedFor($outlet, BankAccount::class, ['bank_name' => 'BCA', 'account_number' => '12300000'.$outlet->id.'0'], ['account_holder' => $holder, 'is_active' => true]);
        $this->seedFor($outlet, BankAccount::class, ['bank_name' => 'Mandiri', 'account_number' => '13700000'.$outlet->id.'0'], ['account_holder' => $holder, 'is_active' => true]);
        $bca = BankAccount::forOutlet($outlet)->where('bank_name', 'BCA')->first();
        $mandiri = BankAccount::forOutlet($outlet)->where('bank_name', 'Mandiri')->first();

        foreach ([
            ['Tunai', PaymentType::Cash, null],
            ['QRIS', PaymentType::Qris, $bca->id],
            ['Transfer BCA', PaymentType::Transfer, $bca->id],
            ['Transfer Mandiri', PaymentType::Transfer, $mandiri->id],
        ] as [$name, $type, $bankId]) {
            $this->seedFor($outlet, PaymentMethod::class, ['name' => $name], ['type' => $type, 'bank_account_id' => $bankId, 'is_active' => true]);
        }

        foreach ([
            ['Member 10%', DiscountType::Percent, 10, DiscountScope::Item],
            ['Pelajar Rp 5.000', DiscountType::Amount, 5000, DiscountScope::Item],
            ['Promo Hari Ini 15%', DiscountType::Percent, 15, DiscountScope::Transaction],
            ['Potongan Rp 10.000', DiscountType::Amount, 10000, DiscountScope::Transaction],
        ] as [$name, $type, $value, $scope]) {
            $this->seedFor($outlet, Discount::class, ['name' => $name], ['type' => $type, 'value' => $value, 'scope' => $scope, 'is_active' => true]);
        }

        foreach (['Sewa Tempat', 'Listrik & Air', 'Gaji & Bonus', 'Perlengkapan', 'Kebersihan', 'Internet & Pulsa', 'Lain-lain'] as $name) {
            $this->seedFor($outlet, ExpenseCategory::class, ['name' => $name], ['is_active' => true]);
        }

        $this->seedFor($outlet, Supplier::class, ['name' => 'Toko Barber Supply'], ['phone' => '0812000'.$outlet->id.'0001', 'is_active' => true]);

        foreach ([['Budi Santoso', true], ['Rudi Hartono', false]] as $i => [$name, $member]) {
            $this->seedFor($outlet, Customer::class, ['name' => $name], [
                'phone' => '0857000'.$outlet->id.str_pad((string) $i, 4, '0', STR_PAD_LEFT), 'is_member' => $member,
            ]);
        }
    }

    /**
     * Upsert idempotent untuk model ber-outlet. Di console tidak ada outlet aktif,
     * jadi global scope dilewati dan outlet_id diisi eksplisit.
     *
     * @param  class-string<Model>  $model
     */
    private function seedFor(Outlet $outlet, string $model, array $keys, array $values): void
    {
        $item = $model::forOutlet($outlet)->withTrashed()->firstOrNew($keys);
        $item->forceFill([...$keys, ...$values, 'outlet_id' => $outlet->id, 'deleted_at' => null])->save();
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
