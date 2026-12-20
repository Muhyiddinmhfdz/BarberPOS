<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\BarberRequest;
use App\Models\Barber;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Inertia\Response;

class BarberController extends MasterDataController
{
    protected function model(): string
    {
        return Barber::class;
    }

    protected function page(): string
    {
        return 'Barbers';
    }

    protected function routeName(): string
    {
        return 'barbers';
    }

    protected function label(): string
    {
        return 'Barber';
    }

    protected function sortable(): array
    {
        return ['name', 'commission_percent', 'created_at', 'updated_at'];
    }

    protected function stats(): array
    {
        $avg = (float) Barber::where('is_active', true)->avg('commission_percent');

        return [...parent::stats(), ['label' => 'Rata-rata komisi', 'value' => rtrim(rtrim(number_format($avg, 2, ',', '.'), '0'), ',').'%', 'tone' => 'sky', 'hint' => 'Barber aktif']];
    }

    protected function searchColumns(): array
    {
        return ['name', 'phone'];
    }

    /** @param  Barber  $item */
    protected function present(Model $item): array
    {
        return $item->only(['id', 'name', 'phone', 'commission_percent', 'is_active']);
    }

    public function store(BarberRequest $request): RedirectResponse
    {
        return $this->storeItem($request->validated());
    }

    public function edit(Barber $barber): Response
    {
        return $this->editItem($barber);
    }

    public function update(BarberRequest $request, Barber $barber): RedirectResponse
    {
        return $this->updateItem($barber, $request->validated());
    }

    public function destroy(Barber $barber): RedirectResponse
    {
        return $this->destroyItem($barber);
    }

    public function toggle(Barber $barber): RedirectResponse
    {
        return $this->toggleItem($barber);
    }

    public function restore(Barber $barber): RedirectResponse
    {
        return $this->restoreItem($barber);
    }
}
