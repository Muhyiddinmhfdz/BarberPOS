<?php

namespace Database\Factories;

use App\Models\Outlet;
use App\Models\Service;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Service> */
class ServiceFactory extends Factory
{
    public function definition(): array
    {
        return [
            'outlet_id' => Outlet::factory(),
            'name' => fake()->unique()->randomElement(['Potong Rambut', 'Cukur Jenggot', 'Hair Wash', 'Coloring', 'Creambath', 'Hair Spa', 'Kids Cut', 'Shaving']).' '.fake()->unique()->numberBetween(1, 9999),
            'price' => fake()->numberBetween(2, 30) * 5000,
            'duration_minutes' => fake()->randomElement([15, 30, 45, 60]),
            'is_active' => true,
        ];
    }
}
