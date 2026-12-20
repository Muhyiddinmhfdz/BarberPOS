<?php

namespace App\Http\Controllers\Concerns;

use Closure;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * try/catch standar untuk aksi simpan/ubah/hapus yang memakai form Inertia.
 *
 * - Validasi, hak akses, 404: diteruskan (Laravel sudah menanganinya dengan benar).
 * - Error lain (DB putus, bug, dll): dicatat ke storage/logs, user kembali ke form
 *   dengan isiannya tetap ada dan pesan error yang aman (tanpa detail teknis).
 */
trait HandlesFailures
{
    /**
     * @param  Closure(): RedirectResponse  $action
     */
    protected function rescue(Closure $action, string $failure): RedirectResponse
    {
        try {
            return $action();
        } catch (ValidationException|AuthorizationException|HttpExceptionInterface $e) {
            throw $e;
        } catch (Throwable $e) {
            report($e);

            return back()->withInput()->with('error', $failure);
        }
    }
}
