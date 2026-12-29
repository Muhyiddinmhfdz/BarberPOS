<?php

namespace App\Enums;

/**
 * Role user pada sebuah outlet (disimpan di outlet_user.role).
 * Satu user bisa memiliki role berbeda di setiap outlet.
 */
enum OutletRole: string
{
    case Owner = 'owner';
    case Admin = 'admin';
    case Cashier = 'cashier';

    public function label(): string
    {
        return match ($this) {
            self::Owner => 'Owner',
            self::Admin => 'Admin',
            self::Cashier => 'Kasir',
        };
    }

    /**
     * @return list<Ability>
     */
    public function abilities(): array
    {
        return match ($this) {
            self::Owner => Ability::cases(),
            self::Admin => [
                Ability::Pos,
                Ability::Transactions,
                Ability::VoidTransactions,
                Ability::Cash,
                Ability::Customers,
                Ability::DeleteCustomers,
                Ability::Barbers,
                Ability::Services,
                Ability::Products,
                Ability::BankAccounts,
                Ability::PaymentMethods,
                Ability::Discounts,
                Ability::Stocks,
                Ability::Expenses,
                Ability::Commissions,
                Ability::Attendance,
                Ability::ManageAttendance,
                Ability::Reports,
            ],
            self::Cashier => [
                Ability::Pos,
                Ability::Transactions,
                Ability::Cash,
                Ability::Customers,
                Ability::Attendance,
            ],
        };
    }

    public function allows(Ability $ability): bool
    {
        return in_array($ability, $this->abilities(), true);
    }

    public function badgeClasses(): string
    {
        return match ($this) {
            self::Owner => 'bg-amber-100 text-amber-800 ring-amber-200',
            self::Admin => 'bg-sky-100 text-sky-800 ring-sky-200',
            self::Cashier => 'bg-emerald-100 text-emerald-800 ring-emerald-200',
        };
    }

    /**
     * @return array<string, string> value => label, untuk <select>.
     */
    public static function options(): array
    {
        return collect(self::cases())
            ->mapWithKeys(fn (self $role) => [$role->value => $role->label()])
            ->all();
    }
}
