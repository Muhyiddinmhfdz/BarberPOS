<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Placeholder modul POS (belum diimplementasikan).
 * Otorisasi sudah dipasang di route via middleware can:<ability>.
 */
class ModuleController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $key = $request->route()->defaults['module'];
        $module = config("pos.modules.{$key}");

        return Inertia::render('Modules/Placeholder', [
            'module' => [
                'key' => $key,
                'label' => $module['label'],
                'icon' => $module['icon'],
                'description' => $module['description'],
            ],
        ]);
    }
}
