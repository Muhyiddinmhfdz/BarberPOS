<?php

namespace App\Http\Requests\Finance;

use App\Enums\MoneySource;
use App\Http\Requests\MasterData\MasterDataRequest;
use Illuminate\Validation\Rule;

class ExpenseRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return ['spent_on' => 'text', 'expense_category_id' => 'integer', 'amount' => 'integer', 'description' => 'text', 'paid_from' => 'text'];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $today = now(config('pos.timezone'))->toDateString();

        return [
            'spent_on' => ['required', 'date_format:Y-m-d', "before_or_equal:{$today}"],
            'expense_category_id' => ['required', 'integer', Rule::exists('expense_categories', 'id')->where('outlet_id', currentOutlet()->id)->whereNull('deleted_at')],
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'description' => ['required', 'string', 'max:255'],
            'paid_from' => ['required', Rule::enum(MoneySource::class)],
        ];
    }

    public function attributes(): array
    {
        return [
            'spent_on' => 'tanggal',
            'expense_category_id' => 'kategori',
            'amount' => 'nominal',
            'description' => 'keterangan',
            'paid_from' => 'sumber dana',
        ];
    }

    public function messages(): array
    {
        return ['spent_on.before_or_equal' => 'Tanggal tidak boleh setelah hari ini.'];
    }
}
