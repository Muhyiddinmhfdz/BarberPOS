<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\CustomerRequest;
use App\Models\Customer;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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
        $today = now(config('pos.timezone'));
        $newThisMonth = Customer::where('created_at', '>=', $today->copy()->startOfMonth()->utc())->count();

        return [
            ['label' => 'Total Pelanggan', 'value' => $total, 'tone' => 'slate'],
            ['label' => 'Member', 'value' => $members, 'tone' => 'amber', 'hint' => $total ? round($members / $total * 100).'% dari total' : null],
            ['label' => 'Baru bulan ini', 'value' => $newThisMonth, 'tone' => 'emerald', 'hint' => $today->locale('id')->translatedFormat('F Y')],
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

    /** Ringkasan kunjungan + transaksi pelanggan, terbaru dulu. Transaksi batal tampil tetapi tidak dihitung. */
    public function history(Customer $customer): JsonResponse
    {
        $paid = $customer->transactions()->whereNull('voided_at');
        $transactions = $customer->transactions()
            ->with('items:id,transaction_id,name,quantity,barber_name')
            ->latest('paid_at')->latest('id')
            ->simplePaginate(10);

        return response()->json(['data' => [
            'summary' => [
                'visits' => (clone $paid)->count(),
                'spent' => (int) (clone $paid)->sum('total'),
                'last_visit' => (clone $paid)->latest('paid_at')->first()?->paid_at->toIso8601String(),
            ],
            'transactions' => $transactions->getCollection()->map(fn (Transaction $t) => [
                'id' => $t->id,
                'paid_at' => $t->paid_at->toIso8601String(),
                'items' => $t->items->map(fn (TransactionItem $i) => $i->quantity > 1 ? "{$i->name} ×{$i->quantity}" : $i->name)->values(),
                'barbers' => $t->items->pluck('barber_name')->filter()->unique()->values(),
                'total' => $t->total,
                'voided' => $t->isVoided(),
            ]),
            'next_page' => $transactions->hasMorePages() ? $transactions->currentPage() + 1 : null,
        ]]);
    }

    public function store(CustomerRequest $request): JsonResponse
    {
        return $this->storeItem($request->validated());
    }

    public function update(CustomerRequest $request, Customer $customer): JsonResponse
    {
        return $this->updateItem($customer, $request->validated());
    }

    public function destroy(Customer $customer): JsonResponse
    {
        return $this->destroyItem($customer);
    }

    public function restore(Customer $customer): JsonResponse
    {
        return $this->restoreItem($customer);
    }
}
