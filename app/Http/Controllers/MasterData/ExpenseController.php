<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\Finance\ExpenseRequest;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Support\FundSource;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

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
            'bank' => ctype_digit((string) $request->query('bank')) ? (int) $request->query('bank') : null,
        ];
    }

    protected function applyExtraFilters(Builder $query, array $filters): void
    {
        $query->when($filters['from'], fn ($q, $v) => $q->where('spent_on', '>=', $v))
            ->when($filters['to'], fn ($q, $v) => $q->where('spent_on', '<=', $v))
            ->when($filters['category'], fn ($q, $v) => $q->where('expense_category_id', $v))
            ->when($filters['bank'], fn ($q, $v) => $q->where('bank_account_id', $v));
    }

    protected function stats(): array
    {
        $today = now(config('pos.timezone'));
        $month = Expense::where('spent_on', '>=', $today->copy()->startOfMonth()->toDateString())->where('spent_on', '<=', $today->toDateString());
        $rp = fn (int $n) => 'Rp '.number_format($n, 0, ',', '.');

        return [
            ['label' => 'Hari ini', 'value' => $rp((int) Expense::where('spent_on', $today->toDateString())->sum('amount')), 'tone' => 'slate'],
            ['label' => 'Bulan ini', 'value' => $rp((int) (clone $month)->sum('amount')), 'tone' => 'amber', 'hint' => (clone $month)->count().' catatan'],
            // Dua rekening dengan pengeluaran terbesar bulan ini.
            ...(clone $month)->whereNotNull('bank_label')->groupBy('bank_label')->orderByDesc(DB::raw('SUM(amount)'))->limit(2)
                ->pluck(DB::raw('SUM(amount)'), 'bank_label')
                ->map(fn ($sum, $bank) => ['label' => $bank, 'value' => $rp((int) $sum), 'tone' => 'sky', 'hint' => 'Bulan ini dari rekening ini'])
                ->values()->all(),
        ];
    }

    protected function pageProps(): array
    {
        return [
            'categories' => ExpenseCategory::orderBy('name')->get(['id', 'name', 'is_active']),
            'banks' => FundSource::banks(),
            'today' => now(config('pos.timezone'))->toDateString(),
            'cashOpenedAt' => FundSource::cashOpenedAt()?->toIso8601String(),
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
            'bank_account_id' => $item->bank_account_id,
            'cash_at' => $item->cash_at?->toIso8601String(),
            'paid_from_label' => FundSource::label($item->paid_from, $item->bank_label),
            'user' => $item->user?->name,
            'name' => $item->description,
        ];
    }

    /** @param  array<string, mixed>  $data */
    private function fill(Expense $expense, array $data): Expense
    {
        if ($expense->exists) {
            FundSource::ensureUnlocked($expense->cash_at, $expense->amount, $expense->bank_account_id, $data);
        }

        $category = ExpenseCategory::findOrFail($data['expense_category_id']);
        $source = FundSource::resolve($data, $expense->exists ? $expense->getOriginal('bank_account_id') : null);
        $expense->fill(collect($data)->except(['bank_account_id'])->all());
        $expense->forceFill([...$source, 'cash_at' => FundSource::cashAt($source['paid_from'], $expense->cash_at)]);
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
