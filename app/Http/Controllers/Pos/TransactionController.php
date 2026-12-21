<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Http\Requests\Pos\StoreTransactionRequest;
use App\Models\Transaction;
use App\Services\CurrentOutletService;
use App\Services\TransactionService;
use App\Support\Receipt;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * POST /pos/api/transactions — simpan transaksi dari layar kasir, balas data struk.
 */
class TransactionController extends Controller
{
    public function store(StoreTransactionRequest $request, TransactionService $service, CurrentOutletService $currentOutlet): JsonResponse
    {
        try {
            [$transaction, $created] = $service->create($request->validated(), $request->user());
        } catch (HttpExceptionInterface|ValidationException $e) {
            throw $e;
        } catch (UniqueConstraintViolationException $e) {
            // Request yang sama terkirim dua kali bersamaan: pakai transaksi yang sudah tersimpan.
            $transaction = Transaction::where('uuid', $request->validated('uuid'))->first() ?? throw $e;
            $created = false;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'Transaksi gagal disimpan. Keranjang tidak berubah, silakan coba lagi.'], 500);
        }

        return response()->json([
            'message' => $created ? "Transaksi {$transaction->number} berhasil disimpan." : "Transaksi {$transaction->number} sudah tersimpan sebelumnya.",
            'data' => Receipt::from($transaction, $currentOutlet->get()),
        ], $created ? 201 : 200);
    }
}
