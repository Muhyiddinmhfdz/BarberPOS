<?php

namespace Database\Factories;

use App\Models\ExpenseCategory;
use App\Models\Outlet;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<ExpenseCategory> */
class ExpenseCategoryFactory extends Factory
{
    public function definition(): array
    {
        return [
            'outlet_id' => Outlet::factory(),
            'name' => fake()->unique()->randomElement(['Sewa', 'Listrik & Air', 'Gaji', 'Perlengkapan', 'Lain-lain', 'Internet', 'Kebersihan']),
            'is_active' => true,
        ];
    }
}
