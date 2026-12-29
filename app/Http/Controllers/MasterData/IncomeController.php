<?php

namespace App\Http\Controllers\MasterData;

use App\Enums\IncomeKind;
use App\Http\Requests\Finance\IncomeRequest;
use App\Models\Income;
use App\Support\FundSource;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/** Pemasukan di luar penjualan (modal / pendapatan lain): pola data master (soft delete + pulihkan) + filter tanggal, jenis, akun. */
class IncomeController extends MasterDataController
{
    protected function model(): string
    {
        return Income::class;
    }

    protected function page(): string
    {
        return 'Incomes';
    }

    protected function routeName(): string
    {
        return 'incomes';
    }

    protected function label(): string
    {
        return 'Pemasukan';
    }

    protected function hasStatus(): bool
    {
        return false;
    }

    protected function sortable(): array
    {
        return ['received_on', 'amount', 'created_at', 'updated_at'];
    }

    protected function defaultSort(): string
    {
        return 'received_on';
    }

    protected function defaultDirection(): string
    {
        return 'desc';
    }

    protected function searchColumns(): array
    {
        return ['description', 'bank_label'];
    }

    protected function extraFilters(Request $request): array
    {
        $date = fn (string $key) => ($v = $request->query($key)) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) && Carbon::hasFormat($v, 'Y-m-d') ? $v : null;

        return [
            'from' => $date('from'),
            'to' => $date('to'),
            'kind' => IncomeKind::tryFrom((string) $request->query('kind'))?->value,
            'bank' => ctype_digit((string) $request->query('bank')) ? (int) $request->query('bank') : null,
        ];
    }

    protected function applyExtraFilters(Builder $query, array $filters): void
    {
        $query->when($filters['from'], fn ($q, $v) => $q->where('received_on', '>=', $v))
            ->when($filters['to'], fn ($q, $v) => $q->where('received_on', '<=', $v))
            ->when($filters['kind'], fn ($q, $v) => $q->where('kind', $v))
            ->when($filters['bank'], fn ($q, $v) => $q->where('bank_account_id', $v));
    }

    protected function stats(): array
    {
        $today = now(config('pos.timezone'));
        $month = Income::where('received_on', '>=', $today->copy()->startOfMonth()->toDateString())->where('received_on', '<=', $today->toDateString());
        $rp = fn (int $n) => 'Rp '.number_format($n, 0, ',', '.');

        return [
            ['label' => 'Bulan ini', 'value' => $rp((int) (clone $month)->sum('amount')), 'tone' => 'emerald', 'hint' => (clone $month)->count().' catatan'],
            ['label' => 'Pendapatan lain bulan ini', 'value' => $rp((int) (clone $month)->where('kind', IncomeKind::Other)->sum('amount')), 'tone' => 'sky', 'hint' => 'Ikut laba rugi'],
            ['label' => 'Total modal disetor', 'value' => $rp((int) Income::where('kind', IncomeKind::Capital)->sum('amount')), 'tone' => 'slate', 'hint' => 'Semua periode, bukan laba'],
        ];
    }

    protected function pageProps(): array
    {
        return [
            'kinds' => IncomeKind::options(),
            'banks' => FundSource::banks(incoming: true),
            'today' => now(config('pos.timezone'))->toDateString(),
            'cashOpenedAt' => FundSource::cashOpenedAt()?->toIso8601String(),
        ];
    }

    /** @param  Income  $item */
    protected function present(Model $item): array
    {
        $item->loadMissing('user');

        return [
            'id' => $item->id,
            'received_on' => $item->received_on->toDateString(),
            'kind' => $item->kind->value,
            'kind_label' => $item->kind->label(),
            'amount' => $item->amount,
            'description' => $item->description,
            'received_to' => $item->received_to->value,
            'bank_account_id' => $item->bank_account_id,
            'cash_at' => $item->cash_at?->toIso8601String(),
            'received_to_label' => FundSource::label($item->received_to, $item->bank_label),
            'user' => $item->user?->name,
            'name' => $item->description,
        ];
    }

    /** @param  array<string, mixed>  $data */
    private function fill(Income $income, array $data): Income
    {
        if ($income->exists) {
            FundSource::ensureUnlocked($income->cash_at, $income->amount, $income->bank_account_id, $data);
        }

        $source = FundSource::resolve($data, $income->exists ? $income->getOriginal('bank_account_id') : null, incoming: true);
        $income->fill(collect($data)->except(['bank_account_id'])->all());
        $income->forceFill([
            'received_to' => $source['paid_from'],
            'bank_account_id' => $source['bank_account_id'],
            'bank_label' => $source['bank_label'],
            'cash_at' => FundSource::cashAt($source['paid_from'], $income->cash_at),
        ]);

        return $income;
    }

    public function store(IncomeRequest $request): JsonResponse
    {
        return $this->attempt(function () use ($request) {
            $income = $this->fill(new Income, $request->validated());
            $income->user_id = $request->user()->id;
            $income->save();

            return ["Pemasukan {$income->description} dicatat.", $income, 201];
        }, 'Pemasukan gagal disimpan. Silakan coba lagi.');
    }

    public function update(IncomeRequest $request, Income $income): JsonResponse
    {
        return $this->attempt(function () use ($request, $income) {
            $this->fill($income, $request->validated())->save();

            return ["Pemasukan {$income->description} diperbarui.", $income];
        }, 'Perubahan pemasukan gagal disimpan. Silakan coba lagi.');
    }

    public function destroy(Income $income): JsonResponse
    {
        return $this->destroyItem($income);
    }

    public function restore(Income $income): JsonResponse
    {
        return $this->restoreItem($income);
    }
}
