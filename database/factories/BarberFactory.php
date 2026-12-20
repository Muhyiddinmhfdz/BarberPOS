<?php

namespace Database\Factories;

use App\Models\Barber;
use App\Models\Outlet;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Barber> */
class BarberFactory extends Factory
{
    public function definition(): array
    {
        return [
            'outlet_id' => Outlet::factory(),
            'name' => fake()->unique()->firstName(),
            'phone' => fake()->numerify('08##########'),
            'commission_percent' => fake()->randomElement([30, 35, 40, 50]),
            'is_active' => true,
        ];
    }
}
