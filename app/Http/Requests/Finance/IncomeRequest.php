<?php

namespace App\Http\Requests\Finance;

use App\Enums\IncomeKind;
use App\Http\Requests\MasterData\MasterDataRequest;
use App\Support\FundSource;
use Illuminate\Validation\Rule;

class IncomeRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return ['received_on' => 'text', 'kind' => 'text', 'amount' => 'integer', 'description' => 'text', 'bank_account_id' => 'integer'];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $today = now(config('pos.timezone'))->toDateString();

        return [
            'received_on' => ['required', 'date_format:Y-m-d', "before_or_equal:{$today}"],
            'kind' => ['required', Rule::enum(IncomeKind::class)],
            'amount' => ['required', 'integer', 'min:1', 'max:10000000000'],
            'description' => ['required', 'string', 'max:255'],
            ...FundSource::rules(incoming: true),
        ];
    }

    public function attributes(): array
    {
        return [
            'received_on' => 'tanggal',
            'kind' => 'jenis pemasukan',
            'amount' => 'nominal',
            'description' => 'keterangan',
            ...FundSource::attributes(),
        ];
    }

    public function messages(): array
    {
        return ['received_on.before_or_equal' => 'Tanggal tidak boleh setelah hari ini.', ...FundSource::messages(incoming: true)];
    }
}
