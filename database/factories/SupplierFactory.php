<?php

namespace Database\Factories;

use App\Models\Outlet;
use App\Models\Supplier;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Supplier> */
class SupplierFactory extends Factory
{
    public function definition(): array
    {
        return [
            'outlet_id' => Outlet::factory(),
            'name' => 'Toko '.fake()->unique()->lastName(),
            'phone' => '08'.fake()->numerify('##########'),
            'is_active' => true,
        ];
    }
}
