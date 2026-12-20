<?php

namespace App\Http\Requests\Management;

use App\Enums\OutletRole;
use App\Models\User;
use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

/**
 * Tambah / edit user beserta akses outletnya.
 *
 * Format input akses:
 *   access[<outlet_id>][enabled] = 1
 *   access[<outlet_id>][role]    = owner|admin|cashier
 */
class OutletUserRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $clean = Sanitizer::apply($this->all(), ['name' => 'text', 'email' => 'email', 'username' => 'text']);

        if (array_key_exists('username', $clean)) {
            $clean['username'] = User::normalizeUsername($clean['username']);
        }

        $this->merge($clean);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return User::usernameMessages();
    }

    public function authorize(): bool
    {
        /** @var User|null $target */
        $target = $this->route('user');

        return $target
            ? $this->user()->can('update', $target)
            : $this->user()->can('create', User::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var User|null $target */
        $target = $this->route('user');
        $identityEditable = ! $target || $this->user()->can('updateIdentity', $target);

        $rules = [
            'access' => ['required', 'array'],
            'access.*' => ['array'],
            'access.*.enabled' => ['nullable', 'boolean'],
            'access.*.role' => ['required', Rule::enum(OutletRole::class)],
        ];

        if ($identityEditable) {
            $rules += [
                'name' => ['required', 'string', 'max:255'],
                'username' => User::usernameRules($target),
                'email' => [
                    'required', 'string', 'lowercase', 'email', 'max:255',
                    Rule::unique(User::class)->ignore($target),
                ],
                'password' => $target
                    ? ['nullable', 'confirmed', Password::defaults()]
                    : ['required', 'confirmed', Password::defaults()],
            ];
        }

        return $rules;
    }

    /**
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $ownedIds = $this->user()->ownedOutlets()->pluck('outlets.id')->map(fn ($id) => (int) $id)->all();
                $assignments = $this->assignments();

                if (array_diff(array_keys($assignments), $ownedIds) !== []) {
                    $validator->errors()->add('access', 'Anda hanya dapat memberi akses ke outlet milik Anda.');
                }

                if ($assignments === []) {
                    $validator->errors()->add('access', 'Pilih minimal satu outlet.');
                }
            },
        ];
    }

    /**
     * Outlet yang dicentang beserta role-nya.
     *
     * @return array<int, string> outlet_id => role
     */
    public function assignments(): array
    {
        return collect($this->input('access', []))
            ->filter(fn ($row) => is_array($row) && filter_var($row['enabled'] ?? false, FILTER_VALIDATE_BOOLEAN))
            ->mapWithKeys(fn ($row, $outletId) => [(int) $outletId => (string) $row['role']])
            ->all();
    }

    /**
     * Data identitas user yang sudah tervalidasi (password kosong = tidak diubah).
     *
     * @return array<string, string>
     */
    public function identity(): array
    {
        return collect($this->safe()->only(['name', 'username', 'email', 'password']))
            ->filter(fn ($value) => $value !== null && $value !== '')
            ->all();
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => 'nama',
            'access.*.role' => 'role',
        ];
    }
}
