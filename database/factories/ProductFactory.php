<?php

namespace Database\Factories;

use App\Models\Outlet;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Product> */
class ProductFactory extends Factory
{
    public function definition(): array
    {
        return [
            'outlet_id' => Outlet::factory(),
            'name' => fake()->randomElement(['Pomade', 'Hair Tonic', 'Shampoo', 'Hair Wax', 'Beard Oil']).' '.fake()->unique()->numberBetween(1, 9999),
            'price' => fake()->numberBetween(4, 40) * 5000,
            'is_active' => true,
        ];
    }
}
