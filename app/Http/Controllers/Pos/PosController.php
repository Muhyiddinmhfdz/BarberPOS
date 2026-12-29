<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Layar POS (React). Data bisnis diambil lewat API (pos/api/*)
 * dan disimpan di perangkat agar POS tetap jalan saat offline.
 */
class PosController extends Controller
{
    public function __invoke(): Response
    {
        return Inertia::render('Pos/Index');
    }
}
