<?php

namespace App\Http\Controllers\MasterData;

use App\Enums\PaymentType;
use App\Http\Requests\MasterData\PaymentMethodRequest;
use App\Models\BankAccount;
use App\Models\PaymentMethod;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentMethodController extends MasterDataController
{
    protected function model(): string
    {
        return PaymentMethod::class;
    }

    protected function page(): string
    {
        return 'PaymentMethods';
    }

    protected function routeName(): string
    {
        return 'payment-methods';
    }

    protected function label(): string
    {
        return 'Metode bayar';
    }

    protected function sortable(): array
    {
        return ['name', 'type', 'created_at', 'updated_at'];
    }

    protected function searchColumns(): array
    {
        return ['name'];
    }

    protected function extraFilters(Request $request): array
    {
        return ['type' => PaymentType::tryFrom((string) $request->query('type'))?->value];
    }

    protected function applyExtraFilters(Builder $query, array $filters): void
    {
        $query->when($filters['type'], fn (Builder $q, string $type) => $q->where('type', $type));
    }

    protected function stats(): array
    {
        $byType = PaymentMethod::where('is_active', true)->toBase()->selectRaw('type, count(*) as total')->groupBy('type')->pluck('total', 'type');

        return [
            ...array_slice(parent::stats(), 0, 2),
            [
                'label' => 'Aktif per jenis',
                'value' => collect(PaymentType::cases())->map(fn (PaymentType $t) => "{$t->label()} ".($byType[$t->value] ?? 0))->implode(' · '),
                'tone' => 'sky',
                'hint' => 'Pilihan yang muncul saat bayar',
            ],
        ];
    }

    protected function pageProps(): array
    {
        return [
            'types' => PaymentType::options(),
            'bankAccounts' => BankAccount::where('is_active', true)->where('type', 'bank')->where('for_sales', true)->orderBy('bank_name')->get()
                ->map(fn (BankAccount $b) => ['value' => $b->id, 'label' => $b->label()]),
        ];
    }

    /** @param  PaymentMethod  $item */
    protected function present(Model $item): array
    {
        return [
            ...$item->only(['id', 'name', 'bank_account_id', 'is_active']),
            'type' => $item->type->value,
            'type_label' => $item->type->label(),
            'bank_account' => $item->bankAccount?->label(),
            'bank_account_deleted' => (bool) $item->bankAccount?->trashed(),
        ];
    }

    public function store(PaymentMethodRequest $request): JsonResponse
    {
        return $this->storeItem($request->validated());
    }

    public function update(PaymentMethodRequest $request, PaymentMethod $paymentMethod): JsonResponse
    {
        return $this->updateItem($paymentMethod, $request->validated());
    }

    public function destroy(PaymentMethod $paymentMethod): JsonResponse
    {
        return $this->destroyItem($paymentMethod);
    }

    public function toggle(PaymentMethod $paymentMethod): JsonResponse
    {
        return $this->toggleItem($paymentMethod);
    }

    public function restore(PaymentMethod $paymentMethod): JsonResponse
    {
        return $this->restoreItem($paymentMethod);
    }
}
