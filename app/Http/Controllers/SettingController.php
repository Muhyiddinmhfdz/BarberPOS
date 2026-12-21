<?php

namespace App\Http\Controllers;

use App\Enums\CommissionBase;
use App\Http\Requests\Settings\UpdateSettingsRequest;
use App\Models\Outlet;
use App\Services\CurrentOutletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

/** Setting outlet aktif: identitas, struk (logo, tagline, pesan penutup) & aturan operasional. Khusus owner. */
class SettingController extends Controller
{
    public function __construct(private CurrentOutletService $currentOutlet) {}

    public function edit(): Response
    {
        return Inertia::render('Settings/Edit', [
            'settings' => $this->present($this->currentOutlet->get()),
            'commissionBases' => CommissionBase::options(),
        ]);
    }

    public function update(UpdateSettingsRequest $request): JsonResponse
    {
        $data = $request->validated();
        $outlet = $this->currentOutlet->get();

        try {
            $outlet->fill(collect($data)->only(['name', 'address', 'phone', 'email'])->all());
            $outlet->settings = [...($outlet->settings ?? []), ...collect($data)->only(array_keys(Outlet::SETTING_DEFAULTS))->all()];
            $outlet->save();

            return response()->json(['message' => 'Setting outlet disimpan.', 'data' => $this->present($outlet)]);
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Setting gagal disimpan. Silakan coba lagi.'], 500);
        }
    }

    /** Unggah logo (PNG/JPG/WEBP, maks 1 MB). Dikirim lewat fetch FormData. */
    public function logo(Request $request): JsonResponse
    {
        $request->validate(
            ['logo' => ['required', 'image', 'mimes:png,jpg,jpeg,webp', 'max:1024', 'dimensions:max_width=2000,max_height=2000']],
            ['logo.max' => 'Ukuran logo maksimal 1 MB.', 'logo.dimensions' => 'Ukuran gambar maksimal 2000 × 2000 piksel.'],
            ['logo' => 'logo'],
        );
        $outlet = $this->currentOutlet->get();

        try {
            $path = $request->file('logo')->store('logos', 'public');
            $old = $outlet->logo_path;
            $outlet->forceFill(['logo_path' => $path])->save();
            if ($old) {
                Storage::disk('public')->delete($old);
            }

            return response()->json(['message' => 'Logo diperbarui.', 'data' => $this->present($outlet)]);
        } catch (ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Logo gagal diunggah. Silakan coba lagi.'], 500);
        }
    }

    public function deleteLogo(): JsonResponse
    {
        $outlet = $this->currentOutlet->get();

        try {
            if ($outlet->logo_path) {
                Storage::disk('public')->delete($outlet->logo_path);
            }
            $outlet->forceFill(['logo_path' => null])->save();

            return response()->json(['message' => 'Logo dihapus.', 'data' => $this->present($outlet)]);
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Logo gagal dihapus. Silakan coba lagi.'], 500);
        }
    }

    /** @return array<string, mixed> */
    private function present(Outlet $outlet): array
    {
        return [
            ...$outlet->only(['name', 'code', 'address', 'phone', 'email']),
            ...$outlet->allSettings(),
            'logo_url' => $outlet->logoUrl(),
        ];
    }
}
