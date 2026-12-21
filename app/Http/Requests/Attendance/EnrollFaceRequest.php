<?php

namespace App\Http\Requests\Attendance;

use Illuminate\Foundation\Http\FormRequest;

/** Daftar wajah kapster: 3-5 sampel vektor wajah + persetujuan kapster (data biometrik, UU PDP). */
class EnrollFaceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'descriptors' => ['required', 'array', 'min:3', 'max:5'],
            'descriptors.*' => ['required', 'array', 'size:128'],
            'descriptors.*.*' => ['required', 'numeric', 'between:-2,2'],
            'consent' => ['accepted'],
        ];
    }

    public function messages(): array
    {
        return [
            'descriptors.*' => 'Data wajah tidak valid. Ulangi pengambilan wajah.',
            'descriptors.min' => 'Ambil minimal 3 sampel wajah.',
            'consent.accepted' => 'Kapster harus menyetujui penggunaan data wajah untuk absensi.',
        ];
    }
}
