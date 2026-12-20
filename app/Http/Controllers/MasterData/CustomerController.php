<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\CustomerRequest;
use App\Models\Customer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Response;

class CustomerController extends MasterDataController
{
    protected function model(): string
    {
        return Customer::class;
    }

    protected function page(): string
    {
        return 'Customers';
    }

    protected function routeName(): string
    {
        return 'customers';
    }

    protected function label(): string
    {
        return 'Pelanggan';
    }

    protected function sortable(): array
    {
        return ['name', 'phone', 'is_member', 'created_at', 'updated_at'];
    }

    protected function hasStatus(): bool
    {
        return false;
    }

    protected function extraFilters(Request $request): array
    {
        return ['member' => in_array($request->query('member'), ['member', 'regular'], true) ? $request->query('member') : null];
    }

    protected function applyExtraFilters(Builder $query, array $filters): void
    {
        $query->when($filters['member'], fn (Builder $q, string $member) => $q->where('is_member', $member === 'member'));
    }

    protected function stats(): array
    {
        $total = Customer::count();
        $members = Customer::where('is_member', true)->count();
        $newThisMonth = Customer::where('created_at', '>=', now()->startOfMonth())->count();

        return [
            ['label' => 'Total Pelanggan', 'value' => $total, 'tone' => 'slate'],
            ['label' => 'Member', 'value' => $members, 'tone' => 'amber', 'hint' => $total ? round($members / $total * 100).'% dari total' : null],
            ['label' => 'Baru bulan ini', 'value' => $newThisMonth, 'tone' => 'emerald', 'hint' => now()->locale('id')->translatedFormat('F Y')],
        ];
    }

    protected function searchColumns(): array
    {
        return ['name', 'phone', 'email'];
    }

    /** @param  Customer  $item */
    protected function present(Model $item): array
    {
        return $item->only(['id', 'name', 'phone', 'email', 'is_member', 'notes']);
    }

    public function store(CustomerRequest $request): RedirectResponse
    {
        return $this->storeItem($request->validated());
    }

    public function edit(Customer $customer): Response
    {
        return $this->editItem($customer);
    }

    public function update(CustomerRequest $request, Customer $customer): RedirectResponse
    {
        return $this->updateItem($customer, $request->validated());
    }

    public function destroy(Customer $customer): RedirectResponse
    {
        return $this->destroyItem($customer);
    }

    public function restore(Customer $customer): RedirectResponse
    {
        return $this->restoreItem($customer);
    }
}
