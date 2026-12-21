<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
| Stok, pembelian, pengeluaran, kas (buka/tutup) dan setting outlet.
| Semua nominal rupiah (bilangan bulat). Semua tabel bisnis punya outlet_id.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('outlets', function (Blueprint $table) {
            $table->json('settings')->nullable()->after('email');   // struk, aturan stok/kas/komisi
            $table->string('logo_path')->nullable()->after('settings');
        });

        Schema::table('products', function (Blueprint $table) {
            $table->integer('stock')->default(0)->after('price');              // bisa minus jika diizinkan setting
            $table->unsignedInteger('min_stock')->default(0)->after('stock');  // batas peringatan stok menipis
            $table->unsignedBigInteger('cost')->default(0)->after('min_stock'); // harga modal rata-rata (HPP)
        });

        Schema::table('transaction_items', function (Blueprint $table) {
            // total setelah diskon item DAN bagian diskon transaksi = uang yang benar-benar diterima untuk baris ini
            $table->unsignedBigInteger('net_total')->default(0)->after('total');
            $table->unsignedBigInteger('commission_amount')->default(0)->after('barber_commission_percent');
            $table->unsignedBigInteger('cost')->default(0)->after('commission_amount'); // HPP per unit saat terjual
        });

        Schema::create('suppliers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->string('name', 100);
            $table->string('phone', 30)->nullable();
            $table->text('address')->nullable();
            $table->string('notes', 500)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();
            $table->index(['outlet_id', 'name']);
        });

        Schema::create('purchases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->string('number', 40);
            $table->foreignId('supplier_id')->nullable()->constrained()->nullOnDelete();
            $table->string('supplier_name', 100)->nullable();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->date('purchased_on');
            $table->unsignedBigInteger('total');
            $table->string('paid_from', 20);                       // cash_drawer | other
            $table->string('notes', 500)->nullable();
            $table->timestamp('voided_at')->nullable();
            $table->foreignId('voided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('void_reason', 500)->nullable();
            $table->timestamps();
            $table->unique(['outlet_id', 'number']);
            $table->index(['outlet_id', 'purchased_on']);
        });

        Schema::create('purchase_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->string('product_name', 100);
            $table->unsignedInteger('quantity');
            $table->unsignedBigInteger('unit_cost');
            $table->unsignedBigInteger('subtotal');
            $table->timestamps();
        });

        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->string('type', 20);                            // sale|sale_void|purchase|purchase_void|adjust_in|adjust_out|opname
            $table->integer('quantity');                           // + masuk, - keluar
            $table->integer('stock_after');
            $table->unsignedBigInteger('unit_cost')->default(0);
            $table->nullableMorphs('reference');                   // Transaction / Purchase
            $table->string('reference_number', 40)->nullable();
            $table->string('notes', 500)->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
            $table->index(['outlet_id', 'created_at']);
            $table->index(['product_id', 'created_at']);
        });

        Schema::create('expense_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->string('name', 100);
            $table->string('description', 255)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();
            $table->index(['outlet_id', 'name']);
        });

        Schema::create('expenses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->foreignId('expense_category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('category_name', 100);
            $table->date('spent_on');
            $table->unsignedBigInteger('amount');
            $table->string('description', 255);
            $table->string('paid_from', 20);                       // cash_drawer | other
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['outlet_id', 'spent_on']);
        });

        Schema::create('cash_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->foreignId('opened_by')->constrained('users')->restrictOnDelete();
            $table->timestamp('opened_at');
            $table->unsignedBigInteger('opening_cash');
            $table->string('opening_notes', 500)->nullable();
            $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('closed_at')->nullable();
            $table->bigInteger('expected_cash')->nullable();      // dihitung sistem saat tutup
            $table->unsignedBigInteger('counted_cash')->nullable(); // uang fisik di laci
            $table->bigInteger('difference')->nullable();          // counted - expected
            $table->json('summary')->nullable();                   // rincian saat tutup (snapshot)
            $table->string('closing_notes', 500)->nullable();
            $table->timestamps();
            $table->index(['outlet_id', 'opened_at']);
            $table->index(['outlet_id', 'closed_at']);
        });

        Schema::create('cash_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->foreignId('cash_session_id')->constrained()->cascadeOnDelete();
            $table->string('type', 10);                            // in | out
            $table->unsignedBigInteger('amount');
            $table->string('description', 255);
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->timestamps();
        });

        $this->backfillTransactionItems();
    }

    /** Isi net_total & komisi untuk transaksi yang sudah ada (diskon transaksi dibagi proporsional). */
    private function backfillTransactionItems(): void
    {
        DB::table('transactions')->orderBy('id')->each(function ($t) {
            $items = DB::table('transaction_items')->where('transaction_id', $t->id)->orderBy('id')->get();
            $base = (int) $items->sum('total');
            $discount = (int) $t->discount_amount;
            $allocated = 0;

            foreach ($items->values() as $i => $item) {
                $share = $i === $items->count() - 1
                    ? $discount - $allocated
                    : ($base > 0 ? intdiv((int) $item->total * $discount, $base) : 0);
                $allocated += $share;
                $net = max(0, (int) $item->total - $share);
                $commission = $item->barber_id && $item->barber_commission_percent
                    ? (int) round($net * (float) $item->barber_commission_percent / 100)
                    : 0;

                DB::table('transaction_items')->where('id', $item->id)->update(['net_total' => $net, 'commission_amount' => $commission]);
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cash_movements');
        Schema::dropIfExists('cash_sessions');
        Schema::dropIfExists('expenses');
        Schema::dropIfExists('expense_categories');
        Schema::dropIfExists('stock_movements');
        Schema::dropIfExists('purchase_items');
        Schema::dropIfExists('purchases');
        Schema::dropIfExists('suppliers');

        Schema::table('transaction_items', fn (Blueprint $table) => $table->dropColumn(['net_total', 'commission_amount', 'cost']));
        Schema::table('products', fn (Blueprint $table) => $table->dropColumn(['stock', 'min_stock', 'cost']));
        Schema::table('outlets', fn (Blueprint $table) => $table->dropColumn(['settings', 'logo_path']));
    }
};
