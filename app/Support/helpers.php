<?php

use App\Models\Outlet;
use App\Services\CurrentOutletService;

if (! function_exists('currentOutlet')) {
    /**
     * Outlet yang sedang aktif untuk user login (sudah tervalidasi aksesnya).
     * Di dalam route ber-middleware "outlet", nilainya dijamin tidak null.
     */
    function currentOutlet(): ?Outlet
    {
        return app(CurrentOutletService::class)->get();
    }
}
