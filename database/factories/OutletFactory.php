<?php

namespace Database\Factories;

use App\Enums\OutletRole;
use App\Models\Outlet;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Outlet>
 */
class OutletFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => 'Barber '.fake()->unique()->city(),
            'code' => strtoupper(fake()->unique()->bothify('???###')),
            'address' => fake()->address(),
            'phone' => fake()->numerify('08##########'),
            'email' => fake()->safeEmail(),
            'is_active' => true,
            // Wajib buka kas dimatikan agar test lain bisa berjualan langsung; aturannya diuji di OpenCashRequiredTest.
            'settings' => ['require_cash_session' => false],
        ];
    }

    public function inactive(): static
    {
        return $this->state(['is_active' => false]);
    }

    /**
     * Tambahkan user ke outlet dengan role tertentu.
     */
    public function withMember(User $user, OutletRole $role = OutletRole::Owner, bool $active = true): static
    {
        return $this->hasAttached($user, ['role' => $role->value, 'is_active' => $active], 'users');
    }
}
