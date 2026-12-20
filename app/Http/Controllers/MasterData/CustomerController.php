<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\CustomerRequest;
use App\Models\Customer;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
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
