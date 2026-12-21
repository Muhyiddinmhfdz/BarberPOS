<?php

namespace App\Http\Requests\Attendance;

use App\Support\Sanitizer;
use Illuminate\Foundation\Http\FormRequest;

/** Satu kali scan di tablet: mode masuk/pulang, vektor wajah, selfie bukti, dan posisi GPS tablet. */
class ScanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(Sanitizer::apply($this->only(['mode', 'latitude', 'longitude', 'accuracy']), [
            'mode' => 'text',
            'latitude' => 'decimal',
            'longitude' => 'decimal',
            'accuracy' => 'decimal',
        ]));
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'mode' => ['required', 'in:in,out'],
            'descriptor' => ['required', 'array', 'size:128'],
            'descriptor.*' => ['required', 'numeric', 'between:-2,2'],
            // JPEG kecil dari kamera tablet (± 20-80 KB), dikirim sebagai data URL.
            'photo' => ['required', 'string', 'max:700000', 'regex:/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['required', 'numeric', 'min:0', 'max:100000'],
        ];
    }

    public function attributes(): array
    {
        return ['mode' => 'jenis absen', 'descriptor' => 'data wajah', 'photo' => 'foto', 'latitude' => 'lokasi', 'longitude' => 'lokasi', 'accuracy' => 'akurasi lokasi'];
    }

    public function messages(): array
    {
        return [
            'descriptor.*' => 'Data wajah tidak valid. Coba scan ulang.',
            'descriptor.size' => 'Data wajah tidak valid. Coba scan ulang.',
            'photo.regex' => 'Foto dari kamera tidak valid. Coba lagi.',
            'latitude.required' => 'Lokasi tablet belum terbaca. Izinkan akses lokasi (GPS) di browser.',
            'longitude.required' => 'Lokasi tablet belum terbaca. Izinkan akses lokasi (GPS) di browser.',
        ];
    }
}
