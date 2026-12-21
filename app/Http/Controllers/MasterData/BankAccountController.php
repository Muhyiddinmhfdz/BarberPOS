<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\BankAccountRequest;
use App\Models\BankAccount;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class BankAccountController extends MasterDataController
{
    protected function model(): string
    {
        return BankAccount::class;
    }

    protected function page(): string
    {
        return 'BankAccounts';
    }

    protected function routeName(): string
    {
        return 'bank-accounts';
    }

    protected function label(): string
    {
        return 'Akun';
    }

    protected function defaultSort(): string
    {
        return 'bank_name';
    }

    protected function sortable(): array
    {
        return ['bank_name', 'account_number', 'account_holder', 'created_at', 'updated_at'];
    }

    protected function searchColumns(): array
    {
        return ['bank_name', 'account_number', 'account_holder'];
    }

    protected function stats(): array
    {
        [$total, $active] = array_column(parent::stats(), 'value');
        $live = BankAccount::where('is_active', true);

        return [
            ['label' => 'Total akun', 'value' => $total, 'tone' => 'slate', 'hint' => BankAccount::where('type', 'cash')->count().' kas · '.BankAccount::where('type', 'bank')->count().' bank'],
            ['label' => 'Aktif', 'value' => $active, 'tone' => 'emerald', 'hint' => ($total - $active).' nonaktif'],
            ['label' => 'Untuk penjualan', 'value' => (clone $live)->where('for_sales', true)->count(), 'tone' => 'sky', 'hint' => 'Menerima uang penjualan'],
            ['label' => 'Untuk pembelian', 'value' => (clone $live)->where('for_purchases', true)->count(), 'tone' => 'amber', 'hint' => 'Sumber dana pembelian & pengeluaran'],
        ];
    }

    /** @param  BankAccount  $item */
    protected function present(Model $item): array
    {
        return [
            ...$item->only(['id', 'type', 'bank_name', 'account_number', 'account_holder', 'for_sales', 'for_purchases', 'is_active']),
            'name' => $item->name,
            'methods' => $item->paymentMethods()->pluck('name'),
        ];
    }

    public function store(BankAccountRequest $request): JsonResponse
    {
        return $this->storeItem($request->accountData());
    }

    public function update(BankAccountRequest $request, BankAccount $bankAccount): JsonResponse
    {
        $data = $request->accountData();
        $this->guardSalesUse($bankAccount, $data);

        return $this->updateItem($bankAccount, $data);
    }

    public function destroy(BankAccount $bankAccount): JsonResponse
    {
        return $this->guardInUse($bankAccount) ?? $this->destroyItem($bankAccount);
    }

    public function toggle(BankAccount $bankAccount): JsonResponse
    {
        return ($bankAccount->is_active ? $this->guardInUse($bankAccount) : null) ?? $this->toggleItem($bankAccount);
    }

    public function restore(BankAccount $bankAccount): JsonResponse
    {
        return $this->restoreItem($bankAccount);
    }

    /**
     * Akun yang dipakai metode bayar (QRIS/transfer) harus tetap jenis bank & boleh untuk penjualan.
     *
     * @param  array<string, mixed>  $data
     */
    private function guardSalesUse(BankAccount $account, array $data): void
    {
        $methods = $account->paymentMethods()->pluck('name');
        if ($methods->isEmpty()) {
            return;
        }
        if ($data['type'] === 'cash') {
            throw ValidationException::withMessages(['type' => "Akun ini dipakai metode bayar {$methods->implode(', ')}, jadi harus tetap jenis bank."]);
        }
        if (! ($data['for_sales'] ?? true)) {
            throw ValidationException::withMessages(['for_sales' => "Masih dipakai metode bayar {$methods->implode(', ')}. Ganti akun di metode tersebut dulu."]);
        }
    }

    /** Rekening yang masih dipakai metode pembayaran tidak boleh dihapus / dinonaktifkan. */
    private function guardInUse(BankAccount $bankAccount): ?JsonResponse
    {
        $methods = $bankAccount->paymentMethods()->pluck('name');

        return $methods->isEmpty() ? null : response()->json([
            'message' => "Rekening masih dipakai metode bayar: {$methods->implode(', ')}. Ganti rekening di metode tersebut dulu.",
        ], 409);
    }
}
