<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Transaksi POS. Nama, harga, barber dan metode bayar disalin (snapshot) ke baris
| transaksi, jadi struk lama tidak berubah walau data master diedit/dihapus.
| Semua nominal dalam rupiah (bilangan bulat).
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outlet_id')->constrained()->restrictOnDelete();
            $table->uuid('uuid');                                   // dari perangkat kasir, cegah transaksi dobel
            $table->string('number', 40);                           // nomor struk, unik per outlet
            $table->foreignId('user_id')->constrained()->restrictOnDelete(); // kasir
            $table->foreignId('customer_id')->nullable()->constrained()->nullOnDelete();
            $table->string('customer_name', 100)->nullable();
            $table->unsignedBigInteger('subtotal');                 // total baris sebelum diskon item
            $table->unsignedBigInteger('item_discount');            // jumlah diskon per item
            $table->string('discount_type', 10)->nullable();        // diskon transaksi: amount|percent
            $table->decimal('discount_value', 12, 2)->default(0);
            $table->unsignedBigInteger('discount_amount')->default(0);
            $table->unsignedBigInteger('total');
            $table->unsignedBigInteger('paid_amount');
            $table->unsignedBigInteger('change_amount')->default(0);
            $table->string('notes', 500)->nullable();
            $table->timestamp('paid_at');
            $table->timestamps();

            $table->unique(['outlet_id', 'uuid']);
            $table->unique(['outlet_id', 'number']);
            $table->index(['outlet_id', 'paid_at']);
        });

        Schema::create('transaction_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('transaction_id')->constrained()->cascadeOnDelete();
            $table->string('item_type', 10);                        // service|product
            $table->unsignedBigInteger('item_id');
            $table->string('name', 100);
            $table->unsignedBigInteger('price');
            $table->unsignedInteger('quantity');
            $table->unsignedBigInteger('subtotal');                 // price x quantity
            $table->string('discount_type', 10)->nullable();
            $table->decimal('discount_value', 12, 2)->default(0);
            $table->unsignedBigInteger('discount_amount')->default(0);
            $table->unsignedBigInteger('total');
            $table->foreignId('barber_id')->nullable()->constrained()->nullOnDelete();
            $table->string('barber_name', 100)->nullable();
            $table->decimal('barber_commission_percent', 5, 2)->nullable();
            $table->timestamps();

            $table->index(['item_type', 'item_id']);
        });

        Schema::create('transaction_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('transaction_id')->constrained()->cascadeOnDelete();
            $table->foreignId('payment_method_id')->nullable()->constrained()->nullOnDelete();
            $table->string('method_name', 50);
            $table->string('type', 20);
            $table->string('bank_account', 200)->nullable();        // mis. "BCA 1234567890 a.n. ..."
            $table->unsignedBigInteger('amount');
            $table->string('reference', 100)->nullable();           // no. referensi QRIS/transfer
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('transaction_payments');
        Schema::dropIfExists('transaction_items');
        Schema::dropIfExists('transactions');
    }
};
