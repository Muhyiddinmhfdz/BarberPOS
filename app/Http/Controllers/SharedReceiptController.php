<?php

namespace App\Http\Controllers;

use App\Models\Scopes\OutletScope;
use App\Models\Transaction;
use App\Support\Receipt;
use Illuminate\Http\Response;

/**
 * Struk digital untuk pelanggan: dibuka dari link WhatsApp, tanpa login dan tanpa outlet aktif.
 * Halaman Blade mandiri (bukan React) supaya ringan di HP pelanggan dan tidak memasang aplikasi kasir.
 */
class SharedReceiptController extends Controller
{
    public function __invoke(string $token): Response
    {
        // Tanpa outlet aktif scope outlet menutup semua data; di sini kode acaknya yang menjadi izin.
        $transaction = Transaction::withoutGlobalScope(OutletScope::class)->with('outlet')->where('share_token', $token)->first();

        return response()
            ->view('receipt', ['receipt' => $transaction ? Receipt::forCustomer($transaction, $transaction->outlet) : null], $transaction ? 200 : 404)
            ->withHeaders([
                'X-Robots-Tag' => 'noindex, nofollow',
                'Referrer-Policy' => 'no-referrer',
                'Cache-Control' => 'no-store, private',
            ]);
    }
}
