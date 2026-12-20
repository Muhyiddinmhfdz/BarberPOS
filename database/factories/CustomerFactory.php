<?php

namespace Database\Factories;

use App\Models\Customer;
use App\Models\Outlet;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Customer> */
class CustomerFactory extends Factory
{
    public function definition(): array
    {
        return [
            'outlet_id' => Outlet::factory(),
            'name' => fake()->name(),
            'phone' => fake()->unique()->numerify('08##########'),
            'is_member' => false,
        ];
    }

    public function member(): static
    {
        return $this->state(['is_member' => true]);
    }
}
