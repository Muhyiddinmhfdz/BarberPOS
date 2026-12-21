<?php

namespace App\Http\Requests\MasterData;

class ExpenseCategoryRequest extends MasterDataRequest
{
    protected function sanitizers(): array
    {
        return ['name' => 'text', 'description' => 'text', 'is_active' => 'boolean'];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100', $this->uniqueInOutlet('expense_categories', 'name', $this->route('expense_category'))],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ];
    }
}
