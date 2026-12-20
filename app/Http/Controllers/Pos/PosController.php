<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Layar POS (React). Data bisnis diambil lewat API (pos/api/*)
 * agar nanti bisa disimpan di perangkat untuk mode offline.
 */
class PosController extends Controller
{
    public function __invoke(): Response
    {
        return Inertia::render('Pos/Index');
    }
}
