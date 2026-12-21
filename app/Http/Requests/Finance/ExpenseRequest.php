<?php

namespace App\Http\Requests\Finance;

use App\Http\Requests\MasterData\MasterDataRequest;
use App\Support\FundSource;
use Illuminate\Validation\Rule;

class ExpenseRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return ['spent_on' => 'text', 'expense_category_id' => 'integer', 'amount' => 'integer', 'description' => 'text', 'paid_from' => 'text', 'bank_account_id' => 'integer'];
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
            ...FundSource::rules(),
        ];
    }

    public function attributes(): array
    {
        return [
            'spent_on' => 'tanggal',
            'expense_category_id' => 'kategori',
            'amount' => 'nominal',
            'description' => 'keterangan',
            ...FundSource::attributes(),
        ];
    }

    public function messages(): array
    {
        return ['spent_on.before_or_equal' => 'Tanggal tidak boleh setelah hari ini.', ...FundSource::messages()];
    }
}
