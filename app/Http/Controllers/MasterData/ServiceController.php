<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\ServiceRequest;
use App\Models\Service;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Inertia\Response;

class ServiceController extends MasterDataController
{
    protected function model(): string
    {
        return Service::class;
    }

    protected function page(): string
    {
        return 'Services';
    }

    protected function routeName(): string
    {
        return 'services';
    }

    protected function label(): string
    {
        return 'Layanan';
    }

    protected function searchColumns(): array
    {
        return ['name', 'description'];
    }

    /** @param  Service  $item */
    protected function present(Model $item): array
    {
        return $item->only(['id', 'name', 'price', 'duration_minutes', 'description', 'is_active']);
    }

    public function store(ServiceRequest $request): RedirectResponse
    {
        return $this->storeItem($request->validated());
    }

    public function edit(Service $service): Response
    {
        return $this->editItem($service);
    }

    public function update(ServiceRequest $request, Service $service): RedirectResponse
    {
        return $this->updateItem($service, $request->validated());
    }

    public function destroy(Service $service): RedirectResponse
    {
        return $this->destroyItem($service);
    }

    public function restore(Service $service): RedirectResponse
    {
        return $this->restoreItem($service);
    }
}
