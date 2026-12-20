<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HandlesFailures;
use App\Http\Requests\ProfileUpdateRequest;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    use HandlesFailures;

    /**
     * Display the user's profile form.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('Profile/Edit', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => session('status'),
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        return $this->rescue(function () use ($request) {
            $request->user()->fill($request->validated());

            if ($request->user()->isDirty('email')) {
                $request->user()->email_verified_at = null;
            }

            $request->user()->save();

            return Redirect::route('profile.edit')->with('status', 'profile-updated');
        }, 'Profil gagal disimpan. Silakan coba lagi.');
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();

        // Jangan biarkan outlet kehilangan satu-satunya owner.
        $soleOwnerOf = $user->ownedOutlets()->get()
            ->filter(fn ($outlet) => $outlet->owners()->count() === 1)
            ->pluck('name');

        if ($soleOwnerOf->isNotEmpty()) {
            throw ValidationException::withMessages([
                'password' => 'Akun tidak bisa dihapus karena Anda satu-satunya owner di: '.$soleOwnerOf->implode(', ').'.',
            ]);
        }

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return Redirect::to('/');
    }
}
