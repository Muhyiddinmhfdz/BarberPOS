<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Http\Requests\Pos\StoreTransactionRequest;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\TransactionPayment;
use App\Services\CurrentOutletService;
use App\Services\TransactionService;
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
            'data' => $this->receipt($transaction, $currentOutlet),
        ], $created ? 201 : 200);
    }

    /** Data struk untuk ditampilkan / dicetak di POS. */
    private function receipt(Transaction $transaction, CurrentOutletService $currentOutlet): array
    {
        $transaction->loadMissing(['items', 'payments', 'cashier']);
        $outlet = $currentOutlet->get();

        return [
            'id' => $transaction->id,
            'uuid' => $transaction->uuid,
            'number' => $transaction->number,
            'paid_at' => $transaction->paid_at->toIso8601String(),
            'paid_at_local' => $transaction->paid_at->timezone(config('pos.timezone'))->format('d/m/Y H:i'),
            'outlet' => ['name' => $outlet->name, 'address' => $outlet->address, 'phone' => $outlet->phone],
            'cashier' => $transaction->cashier->name,
            'customer' => $transaction->customer_name,
            'items' => $transaction->items->map(fn (TransactionItem $i) => [
                'type' => $i->item_type,
                'name' => $i->name,
                'price' => $i->price,
                'quantity' => $i->quantity,
                'subtotal' => $i->subtotal,
                'discount_name' => $i->discount_name,
                'discount_amount' => $i->discount_amount,
                'total' => $i->total,
                'barber' => $i->barber_name,
            ]),
            'subtotal' => $transaction->subtotal,
            'item_discount' => $transaction->item_discount,
            'discount_name' => $transaction->discount_name,
            'discount_amount' => $transaction->discount_amount,
            'total' => $transaction->total,
            'payments' => $transaction->payments->map(fn (TransactionPayment $p) => [
                'name' => $p->method_name,
                'type' => $p->type->value,
                'bank_account' => $p->bank_account,
                'amount' => $p->amount,
                'reference' => $p->reference,
            ]),
            'paid_amount' => $transaction->paid_amount,
            'change_amount' => $transaction->change_amount,
            'notes' => $transaction->notes,
        ];
    }
}
