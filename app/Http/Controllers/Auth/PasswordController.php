<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Throwable;

class PasswordController extends Controller
{
    /**
     * Update the user's password.
     */
    public function update(Request $request): RedirectResponse|JsonResponse
    {
        // Password tidak disanitasi (spasi & simbol adalah bagian dari password).
        $validated = $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'password' => ['required', 'string', 'max:255', Password::defaults(), 'confirmed', 'different:current_password'],
        ], [
            'password.different' => 'Password baru harus berbeda dari password saat ini.',
        ]);

        try {
            $request->user()->update([
                'password' => Hash::make($validated['password']),
            ]);
        } catch (Throwable $e) {
            report($e);

            return $request->expectsJson()
                ? response()->json(['message' => 'Password gagal diubah. Silakan coba lagi.'], 500)
                : back()->with('error', 'Password gagal diubah. Silakan coba lagi.');
        }

        return $request->expectsJson()
            ? response()->json(['message' => 'Password berhasil diubah.'])
            : back()->with('status', 'password-updated');
    }
}
