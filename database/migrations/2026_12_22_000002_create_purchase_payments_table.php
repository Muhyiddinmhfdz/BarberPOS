<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
| Pembayaran pembelian dipisah dari input pembelian:
| - purchases: paid_amount (jumlah terbayar, dijaga oleh PurchaseService) + due_on (jatuh tempo, opsional);
| - purchase_payments: tiap pembayaran/cicilan ke supplier (sumber dana kas laci / di luar kas), bisa dibatalkan.
| Pembelian lama (dulu langsung lunas) dipindahkan menjadi satu pembayaran penuh.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('purchase_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->foreignId('purchase_id')->constrained()->restrictOnDelete();
            $table->date('paid_on');
            $table->unsignedBigInteger('amount');
            $table->string('paid_from', 20);                        // cash_drawer | other
            $table->string('notes', 500)->nullable();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->timestamp('voided_at')->nullable();
            $table->foreignId('voided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('void_reason', 500)->nullable();
            $table->timestamps();
            $table->index(['outlet_id', 'paid_on']);
        });

        Schema::table('purchases', function (Blueprint $table) {
            $table->unsignedBigInteger('paid_amount')->default(0)->after('total');
            $table->date('due_on')->nullable()->after('paid_amount');
        });

        foreach (DB::table('purchases')->get() as $p) {
            DB::table('purchase_payments')->insert([
                'outlet_id' => $p->outlet_id,
                'purchase_id' => $p->id,
                'paid_on' => $p->purchased_on,
                'amount' => $p->total,
                'paid_from' => $p->paid_from,
                'notes' => 'Pembayaran saat pembelian dicatat',
                'user_id' => $p->user_id,
                'voided_at' => $p->voided_at,
                'voided_by' => $p->voided_by,
                'void_reason' => $p->voided_at ? 'Pembelian dibatalkan' : null,
                'created_at' => $p->created_at,
                'updated_at' => $p->updated_at,
            ]);
            DB::table('purchases')->where('id', $p->id)->update(['paid_amount' => $p->voided_at ? 0 : $p->total]);
        }

        Schema::table('purchases', fn (Blueprint $table) => $table->dropColumn('paid_from'));
    }

    public function down(): void
    {
        Schema::table('purchases', fn (Blueprint $table) => $table->string('paid_from', 20)->default('other')->after('total'));

        foreach (DB::table('purchase_payments')->whereNull('voided_at')->get()->groupBy('purchase_id') as $purchaseId => $payments) {
            DB::table('purchases')->where('id', $purchaseId)->update(['paid_from' => $payments->first()->paid_from]);
        }

        Schema::table('purchases', fn (Blueprint $table) => $table->dropColumn(['paid_amount', 'due_on']));
        Schema::dropIfExists('purchase_payments');
    }
};
