<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HandlesFailures;
use App\Http\Requests\ProfileUpdateRequest;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class ProfileController extends Controller
{
    use HandlesFailures;

    /**
     * Display the user's profile form.
     */
    public function edit(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('Profile/Edit', [
            'mustVerifyEmail' => $user instanceof MustVerifyEmail,
            'status' => session('status'),
            'memberSince' => $user->created_at?->timezone(config('pos.timezone'))->toDateString(),
            // Alasan akun tidak bisa dihapus (null = boleh).
            'deleteBlock' => $this->deleteBlock($user),
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse|JsonResponse
    {
        $save = function () use ($request) {
            $request->user()->fill($request->validated());

            if ($request->user()->isDirty('email')) {
                $request->user()->email_verified_at = null;
            }

            $request->user()->save();
        };

        // Dikirim lewat JavaScript (fetch) -> balas JSON.
        if ($request->expectsJson()) {
            try {
                $save();

                return response()->json([
                    'message' => 'Profil berhasil disimpan.',
                    'data' => $request->user()->only(['id', 'name', 'username', 'email']),
                ]);
            } catch (ValidationException|HttpExceptionInterface $e) {
                throw $e;
            } catch (Throwable $e) {
                report($e);

                return response()->json(['message' => 'Profil gagal disimpan. Silakan coba lagi.'], 500);
            }
        }

        return $this->rescue(function () use ($save) {
            $save();

            return Redirect::route('profile.edit')->with('status', 'profile-updated');
        }, 'Profil gagal disimpan. Silakan coba lagi.');
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse|JsonResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();

        if ($block = $this->deleteBlock($user)) {
            throw ValidationException::withMessages(['password' => $block]);
        }

        // Logout dulu (logout menyimpan ulang remember_token; jika setelah delete, user ikut tersimpan lagi).
        Auth::logout();

        try {
            $user->delete();
        } catch (Throwable $e) {
            report($e);
            Auth::login($user); // gagal hapus -> tetap login, bisa mencoba lagi

            if ($request->expectsJson()) {
                return response()->json(['message' => 'Akun gagal dihapus. Silakan coba lagi.'], 500);
            }

            return back()->with('error', 'Akun gagal dihapus. Silakan coba lagi.');
        }

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return $request->expectsJson()
            ? response()->json(['message' => 'Akun dihapus.', 'redirect' => url('/')])
            : Redirect::to('/');
    }

    /**
     * Alasan akun tidak boleh dihapus, atau null jika boleh.
     * - satu-satunya owner sebuah outlet (outlet tidak boleh tanpa owner);
     * - sudah pernah mencatat transaksi (riwayat & struk harus tetap punya nama kasir).
     */
    private function deleteBlock(User $user): ?string
    {
        $soleOwnerOf = $this->soleOwnerOf($user);
        if ($soleOwnerOf->isNotEmpty()) {
            return 'Akun tidak bisa dihapus karena Anda satu-satunya owner di: '.$soleOwnerOf->implode(', ').'. Tambahkan owner lain terlebih dahulu.';
        }

        if (Transaction::withoutGlobalScopes()->where('user_id', $user->id)->exists()) {
            return 'Akun tidak bisa dihapus karena sudah pernah mencatat transaksi (riwayat transaksi harus tetap utuh). Minta owner mencabut akses outlet Anda.';
        }

        return null;
    }

    /** @return Collection<int, string> */
    private function soleOwnerOf(User $user): Collection
    {
        return $user->ownedOutlets()->get()
            ->filter(fn ($outlet) => $outlet->owners()->count() === 1)
            ->pluck('name');
    }
}
