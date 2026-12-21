<?php

namespace App\Http\Controllers\MasterData;

use App\Http\Requests\MasterData\BankAccountRequest;
use App\Models\BankAccount;
use App\Models\PaymentMethod;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;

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
        return 'Rekening';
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
        $used = PaymentMethod::whereNotNull('bank_account_id')->distinct()->count('bank_account_id');

        return [
            ['label' => 'Total Rekening', 'value' => $total, 'tone' => 'slate'],
            ['label' => 'Aktif', 'value' => $active, 'tone' => 'emerald', 'hint' => 'Bisa dipilih di metode bayar'],
            ['label' => 'Nonaktif', 'value' => $total - $active, 'tone' => 'amber'],
            ['label' => 'Dipakai', 'value' => $used, 'tone' => 'sky', 'hint' => 'Terhubung ke metode bayar'],
        ];
    }

    /** @param  BankAccount  $item */
    protected function present(Model $item): array
    {
        return [
            ...$item->only(['id', 'bank_name', 'account_number', 'account_holder', 'is_active']),
            'name' => $item->name,
            'methods' => $item->paymentMethods()->pluck('name'),
        ];
    }

    public function store(BankAccountRequest $request): JsonResponse
    {
        return $this->storeItem($request->validated());
    }

    public function update(BankAccountRequest $request, BankAccount $bankAccount): JsonResponse
    {
        return $this->updateItem($bankAccount, $request->validated());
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

    /** Rekening yang masih dipakai metode pembayaran tidak boleh dihapus / dinonaktifkan. */
    private function guardInUse(BankAccount $bankAccount): ?JsonResponse
    {
        $methods = $bankAccount->paymentMethods()->pluck('name');

        return $methods->isEmpty() ? null : response()->json([
            'message' => "Rekening masih dipakai metode bayar: {$methods->implode(', ')}. Ganti rekening di metode tersebut dulu.",
        ], 409);
    }
}
