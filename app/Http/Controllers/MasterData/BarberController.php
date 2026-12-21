<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\BarberRequest;
use App\Models\Barber;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;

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
        return 'Kapster';
    }

    protected function sortable(): array
    {
        return ['name', 'commission_percent', 'created_at', 'updated_at'];
    }

    protected function stats(): array
    {
        $avg = (float) Barber::where('is_active', true)->avg('commission_percent');

        return [...parent::stats(), ['label' => 'Rata-rata komisi', 'value' => rtrim(rtrim(number_format($avg, 2, ',', '.'), '0'), ',').'%', 'tone' => 'sky', 'hint' => 'Kapster aktif']];
    }

    /** Jumlah sampel wajah absensi ikut dimuat (kolom "Wajah"). */
    protected function applyExtraFilters(Builder $query, array $filters): void
    {
        $query->withCount('faces');
    }

    protected function searchColumns(): array
    {
        return ['name', 'phone'];
    }

    /** @param  Barber  $item */
    protected function present(Model $item): array
    {
        return [
            ...$item->only(['id', 'name', 'phone', 'commission_percent', 'is_active']),
            'face_samples' => $item->faces_count ?? $item->faces()->count(),
        ];
    }

    public function store(BarberRequest $request): JsonResponse
    {
        return $this->storeItem($request->validated());
    }

    public function update(BarberRequest $request, Barber $barber): JsonResponse
    {
        return $this->updateItem($barber, $request->validated());
    }

    public function destroy(Barber $barber): JsonResponse
    {
        return $this->destroyItem($barber);
    }

    public function toggle(Barber $barber): JsonResponse
    {
        return $this->toggleItem($barber);
    }

    public function restore(Barber $barber): JsonResponse
    {
        return $this->restoreItem($barber);
    }
}
