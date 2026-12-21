<?php

namespace Database\Factories;

use App\Models\BankAccount;
use App\Models\Outlet;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<BankAccount> */
class BankAccountFactory extends Factory
{
    public function definition(): array
    {
        return [
            'outlet_id' => Outlet::factory(),
            'bank_name' => fake()->randomElement(['BCA', 'BRI', 'Mandiri', 'BNI']),
            'account_number' => fake()->unique()->numerify('##########'),
            'account_holder' => fake()->name(),
            'is_active' => true,
        ];
    }
}
