<?php

namespace App\Http\Controllers\MasterData;

use App\Enums\DiscountScope;
use App\Enums\DiscountType;
use App\Http\Requests\MasterData\DiscountRequest;
use App\Models\Discount;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DiscountController extends MasterDataController
{
    protected function model(): string
    {
        return Discount::class;
    }

    protected function page(): string
    {
        return 'Discounts';
    }

    protected function routeName(): string
    {
        return 'discounts';
    }

    protected function label(): string
    {
        return 'Diskon';
    }

    protected function sortable(): array
    {
        return ['name', 'value', 'scope', 'created_at', 'updated_at'];
    }

    protected function searchColumns(): array
    {
        return ['name'];
    }

    protected function extraFilters(Request $request): array
    {
        return ['scope' => DiscountScope::tryFrom((string) $request->query('scope'))?->value];
    }

    protected function applyExtraFilters(Builder $query, array $filters): void
    {
        $query->when($filters['scope'], fn (Builder $q, string $scope) => $q->where('scope', $scope));
    }

    protected function stats(): array
    {
        $byScope = Discount::where('is_active', true)->toBase()->selectRaw('scope, count(*) as total')->groupBy('scope')->pluck('total', 'scope');

        return [
            ...array_slice(parent::stats(), 0, 2),
            [
                'label' => 'Aktif per jenis',
                'value' => collect(DiscountScope::cases())->map(fn (DiscountScope $s) => "{$s->label()} ".($byScope[$s->value] ?? 0))->implode(' · '),
                'tone' => 'sky',
                'hint' => 'Pilihan yang muncul di modal Bayar',
            ],
        ];
    }

    protected function pageProps(): array
    {
        return ['types' => DiscountType::options(), 'scopes' => DiscountScope::options()];
    }

    /** @param  Discount  $item */
    protected function present(Model $item): array
    {
        return [
            ...$item->only(['id', 'name', 'is_active']),
            'type' => $item->type->value,
            'value' => (float) $item->value,
            'value_label' => $item->valueLabel(),
            'scope' => $item->scope->value,
            'scope_label' => $item->scope->label(),
        ];
    }

    public function store(DiscountRequest $request): JsonResponse
    {
        return $this->storeItem($request->validated());
    }

    public function update(DiscountRequest $request, Discount $discount): JsonResponse
    {
        return $this->updateItem($discount, $request->validated());
    }

    public function destroy(Discount $discount): JsonResponse
    {
        return $this->destroyItem($discount);
    }

    public function toggle(Discount $discount): JsonResponse
    {
        return $this->toggleItem($discount);
    }

    public function restore(Discount $discount): JsonResponse
    {
        return $this->restoreItem($discount);
    }
}
