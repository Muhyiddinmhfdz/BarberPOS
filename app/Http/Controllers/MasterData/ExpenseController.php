<?php

namespace App\Http\Controllers\MasterData;

use App\Enums\MoneySource;
use App\Http\Requests\Finance\ExpenseRequest;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/** Pengeluaran operasional: pola data master (soft delete + pulihkan) + filter tanggal & kategori. */
class ExpenseController extends MasterDataController
{
    protected function model(): string
    {
        return Expense::class;
    }

    protected function page(): string
    {
        return 'Expenses';
    }

    protected function routeName(): string
    {
        return 'expenses';
    }

    protected function label(): string
    {
        return 'Pengeluaran';
    }

    protected function hasStatus(): bool
    {
        return false;
    }

    protected function sortable(): array
    {
        return ['spent_on', 'amount', 'created_at', 'updated_at'];
    }

    protected function defaultSort(): string
    {
        return 'spent_on';
    }

    protected function defaultDirection(): string
    {
        return 'desc';
    }

    protected function searchColumns(): array
    {
        return ['description', 'category_name'];
    }

    protected function extraFilters(Request $request): array
    {
        $date = fn (string $key) => ($v = $request->query($key)) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) && Carbon::hasFormat($v, 'Y-m-d') ? $v : null;

        return [
            'from' => $date('from'),
            'to' => $date('to'),
            'category' => ctype_digit((string) $request->query('category')) ? (int) $request->query('category') : null,
            'source' => MoneySource::tryFrom((string) $request->query('source'))?->value,
        ];
    }

    protected function applyExtraFilters(Builder $query, array $filters): void
    {
        $query->when($filters['from'], fn ($q, $v) => $q->where('spent_on', '>=', $v))
            ->when($filters['to'], fn ($q, $v) => $q->where('spent_on', '<=', $v))
            ->when($filters['category'], fn ($q, $v) => $q->where('expense_category_id', $v))
            ->when($filters['source'], fn ($q, $v) => $q->where('paid_from', $v));
    }

    protected function stats(): array
    {
        $today = now(config('pos.timezone'));
        $month = Expense::where('spent_on', '>=', $today->copy()->startOfMonth()->toDateString())->where('spent_on', '<=', $today->toDateString());
        $rp = fn (int $n) => 'Rp '.number_format($n, 0, ',', '.');

        return [
            ['label' => 'Hari ini', 'value' => $rp((int) Expense::where('spent_on', $today->toDateString())->sum('amount')), 'tone' => 'slate'],
            ['label' => 'Bulan ini', 'value' => $rp((int) (clone $month)->sum('amount')), 'tone' => 'amber', 'hint' => (clone $month)->count().' catatan'],
            ['label' => 'Dari kas laci', 'value' => $rp((int) (clone $month)->where('paid_from', MoneySource::CashDrawer)->sum('amount')), 'tone' => 'emerald', 'hint' => 'Bulan ini, mengurangi uang laci'],
            ['label' => 'Di luar kas', 'value' => $rp((int) (clone $month)->where('paid_from', MoneySource::Other)->sum('amount')), 'tone' => 'sky', 'hint' => 'Bulan ini, transfer / uang owner'],
        ];
    }

    protected function pageProps(): array
    {
        return [
            'categories' => ExpenseCategory::orderBy('name')->get(['id', 'name', 'is_active']),
            'sources' => MoneySource::options(),
            'today' => now(config('pos.timezone'))->toDateString(),
        ];
    }

    /** @param  Expense  $item */
    protected function present(Model $item): array
    {
        $item->loadMissing('user');

        return [
            'id' => $item->id,
            'spent_on' => $item->spent_on->toDateString(),
            'expense_category_id' => $item->expense_category_id,
            'category_name' => $item->category_name,
            'amount' => $item->amount,
            'description' => $item->description,
            'paid_from' => $item->paid_from->value,
            'paid_from_label' => $item->paid_from->short(),
            'user' => $item->user?->name,
            'name' => $item->description,
        ];
    }

    /** @param  array<string, mixed>  $data */
    private function fill(Expense $expense, array $data): Expense
    {
        $category = ExpenseCategory::findOrFail($data['expense_category_id']);
        $expense->fill($data);
        $expense->expense_category_id = $category->id;
        $expense->category_name = $category->name;

        return $expense;
    }

    public function store(ExpenseRequest $request): JsonResponse
    {
        return $this->attempt(function () use ($request) {
            $expense = $this->fill(new Expense, $request->validated());
            $expense->user_id = $request->user()->id;
            $expense->save();

            return ["Pengeluaran {$expense->description} dicatat.", $expense, 201];
        }, 'Pengeluaran gagal disimpan. Silakan coba lagi.');
    }

    public function update(ExpenseRequest $request, Expense $expense): JsonResponse
    {
        return $this->attempt(function () use ($request, $expense) {
            $this->fill($expense, $request->validated())->save();

            return ["Pengeluaran {$expense->description} diperbarui.", $expense];
        }, 'Perubahan pengeluaran gagal disimpan. Silakan coba lagi.');
    }

    public function destroy(Expense $expense): JsonResponse
    {
        return $this->destroyItem($expense);
    }

    public function restore(Expense $expense): JsonResponse
    {
        return $this->restoreItem($expense);
    }
}
