<?php

namespace Database\Factories;

use App\Enums\DiscountScope;
use App\Enums\DiscountType;
use App\Models\Discount;
use App\Models\Outlet;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Discount> */
class DiscountFactory extends Factory
{
    public function definition(): array
    {
        return [
            'outlet_id' => Outlet::factory(),
            'name' => 'Diskon '.fake()->unique()->numberBetween(1, 9999),
            'type' => DiscountType::Percent,
            'value' => 10,
            'scope' => DiscountScope::Item,
            'is_active' => true,
        ];
    }

    public function amount(int $rupiah): static
    {
        return $this->state(fn () => ['type' => DiscountType::Amount, 'value' => $rupiah]);
    }

    public function percent(float $percent): static
    {
        return $this->state(fn () => ['type' => DiscountType::Percent, 'value' => $percent]);
    }

    public function forTransaction(): static
    {
        return $this->state(fn () => ['scope' => DiscountScope::Transaction]);
    }
}
