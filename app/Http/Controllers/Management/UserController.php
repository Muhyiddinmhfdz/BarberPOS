<?php

namespace App\Http\Controllers\Management;

use App\Enums\OutletRole;
use App\Http\Controllers\Concerns\HandlesFailures;
use App\Http\Controllers\Controller;
use App\Http\Requests\Management\OutletUserRequest;
use App\Models\Outlet;
use App\Models\User;
use App\Services\CurrentOutletService;
use App\Services\OutletMembershipService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    use HandlesFailures;

    public function __construct(
        private readonly CurrentOutletService $currentOutlet,
        private readonly OutletMembershipService $memberships,
    ) {}

    /** User pada OUTLET AKTIF. */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', User::class);

        $outlet = $this->currentOutlet->get();
        $ownedIds = $request->user()->ownedOutlets()->pluck('outlets.id');

        $users = $outlet->users()
            ->with(['outlets' => fn ($q) => $q->whereIn('outlets.id', $ownedIds)->orderBy('outlets.name')])
            ->orderBy('users.name')
            ->paginate(20)
            ->through(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'username' => $u->username,
                'email' => $u->email,
                'is_self' => $u->is($request->user()),
                'role' => ['value' => $u->pivot->role->value, 'label' => $u->pivot->role->label()],
                'is_active' => $u->pivot->is_active,
                'access' => $u->outlets->map(fn (Outlet $o) => ['code' => $o->code, 'role' => $o->pivot->role->label()]),
            ]);

        return Inertia::render('Management/Users/Index', ['users' => $users]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', User::class);

        return Inertia::render('Management/Users/Form', [
            'user' => null,
            'canEditIdentity' => true,
            'ownedOutlets' => $this->ownedOutlets($request->user()),
            'access' => [$this->currentOutlet->id() => OutletRole::Cashier->value],
            'roles' => OutletRole::options(),
        ]);
    }

    public function store(OutletUserRequest $request): RedirectResponse
    {
        return $this->rescue(function () use ($request) {
            $user = $this->memberships->createUser($request->user(), $request->identity(), $request->assignments());

            return redirect()->route('management.users.index')
                ->with('status', "User {$user->name} berhasil ditambahkan.");
        }, 'User gagal ditambahkan. Silakan coba lagi.');
    }

    public function edit(Request $request, User $user): Response
    {
        Gate::authorize('update', $user);

        $ownedOutlets = $this->ownedOutlets($request->user());

        return Inertia::render('Management/Users/Form', [
            'user' => $user->only(['id', 'name', 'username', 'email']),
            'canEditIdentity' => $request->user()->can('updateIdentity', $user),
            'ownedOutlets' => $ownedOutlets,
            'access' => $user->outlets()
                ->whereIn('outlets.id', array_column($ownedOutlets, 'id'))
                ->get()
                ->mapWithKeys(fn (Outlet $o) => [$o->id => $o->pivot->role->value])
                ->all(),
            'roles' => OutletRole::options(),
        ]);
    }

    public function update(OutletUserRequest $request, User $user): RedirectResponse
    {
        return $this->rescue(function () use ($request, $user) {
            DB::transaction(function () use ($request, $user) {
                if ($request->user()->can('updateIdentity', $user)) {
                    $user->update($request->identity());
                }

                $this->memberships->syncAccess($request->user(), $user, $request->assignments());
            });

            return redirect()->route('management.users.index')
                ->with('status', "Akses {$user->name} berhasil diperbarui.");
        }, 'Perubahan user gagal disimpan. Silakan coba lagi.');
    }

    /** Hapus akses user dari outlet aktif (akun user tidak dihapus). */
    public function destroy(User $user): RedirectResponse
    {
        Gate::authorize('delete', $user);

        return $this->rescue(function () use ($user) {
            $outlet = $this->currentOutlet->get();
            $this->memberships->removeFromOutlet($outlet, $user);

            return redirect()->route('management.users.index')
                ->with('status', "Akses {$user->name} ke {$outlet->name} telah dihapus.");
        }, 'Akses user gagal dihapus. Silakan coba lagi.');
    }

    /** Aktifkan / nonaktifkan akses user di outlet aktif. */
    public function toggle(User $user): RedirectResponse
    {
        Gate::authorize('update', $user);

        return $this->rescue(function () use ($user) {
            $active = $this->memberships->toggleActive($this->currentOutlet->get(), $user);

            return back()->with('status', "Akses {$user->name} ".($active ? 'diaktifkan.' : 'dinonaktifkan.'));
        }, 'Status akses user gagal diubah. Silakan coba lagi.');
    }

    /**
     * @return list<array{id: int, name: string, code: string}>
     */
    private function ownedOutlets(User $actor): array
    {
        return $actor->ownedOutlets()->orderBy('outlets.name')->get()
            ->map(fn (Outlet $o) => $o->only(['id', 'name', 'code']))
            ->values()->all();
    }
}
