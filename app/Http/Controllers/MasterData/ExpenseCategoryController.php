<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\ExpenseCategoryRequest;
use App\Models\ExpenseCategory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;

class ExpenseCategoryController extends MasterDataController
{
    protected function model(): string
    {
        return ExpenseCategory::class;
    }

    protected function page(): string
    {
        return 'ExpenseCategories';
    }

    protected function routeName(): string
    {
        return 'expense-categories';
    }

    protected function label(): string
    {
        return 'Kategori';
    }

    protected function searchColumns(): array
    {
        return ['name', 'description'];
    }

    protected function stats(): array
    {
        $stats = parent::stats();
        $stats[1]['hint'] = 'Bisa dipilih saat mencatat pengeluaran';
        $stats[2]['hint'] = 'Tidak bisa dipilih lagi';

        return $stats;
    }

    /** @param  ExpenseCategory  $item */
    protected function present(Model $item): array
    {
        return $item->only(['id', 'name', 'description', 'is_active']);
    }

    public function store(ExpenseCategoryRequest $request): JsonResponse
    {
        return $this->storeItem($request->validated());
    }

    public function update(ExpenseCategoryRequest $request, ExpenseCategory $expenseCategory): JsonResponse
    {
        return $this->updateItem($expenseCategory, $request->validated());
    }

    public function destroy(ExpenseCategory $expenseCategory): JsonResponse
    {
        return $this->destroyItem($expenseCategory);
    }

    public function toggle(ExpenseCategory $expenseCategory): JsonResponse
    {
        return $this->toggleItem($expenseCategory);
    }

    public function restore(ExpenseCategory $expenseCategory): JsonResponse
    {
        return $this->restoreItem($expenseCategory);
    }
}
