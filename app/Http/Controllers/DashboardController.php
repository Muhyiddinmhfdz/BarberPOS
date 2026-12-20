<?php

namespace App\Http\Controllers;

use App\Services\CurrentOutletService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, CurrentOutletService $currentOutlet): Response
    {
        $user = $request->user();
        $outlet = $currentOutlet->get();

        return Inertia::render('Dashboard', [
            'account' => [
                'name' => $user->name,
                'username' => $user->username,
                'email' => $user->email,
                'created_at' => $user->created_at->translatedFormat('d M Y'),
            ],
            'outletDetail' => $outlet->only(['id', 'name', 'code', 'address', 'phone']),
            'outletCount' => $currentOutlet->accessibleOutlets()->count(),
            'memberCount' => $outlet->activeUsers()->count(),
        ]);
    }
}
