<?php

namespace Database\Factories;

use App\Enums\PaymentType;
use App\Models\BankAccount;
use App\Models\Outlet;
use App\Models\PaymentMethod;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<PaymentMethod> */
class PaymentMethodFactory extends Factory
{
    public function definition(): array
    {
        return [
            'outlet_id' => Outlet::factory(),
            'name' => 'Tunai '.fake()->unique()->numberBetween(1, 9999),
            'type' => PaymentType::Cash,
            'bank_account_id' => null,
            'is_active' => true,
        ];
    }

    /** Transfer wajib punya rekening: dibuat otomatis di outlet yang SAMA dengan metode bayarnya. */
    public function transfer(): static
    {
        return $this->state(fn () => ['name' => 'Transfer '.fake()->unique()->numberBetween(1, 9999), 'type' => PaymentType::Transfer])
            ->afterMaking(function (PaymentMethod $method) {
                $method->bank_account_id ??= BankAccount::factory()->create(['outlet_id' => $method->outlet_id])->id;
            });
    }

    public function qris(): static
    {
        return $this->state(fn () => ['name' => 'QRIS '.fake()->unique()->numberBetween(1, 9999), 'type' => PaymentType::Qris]);
    }
}
